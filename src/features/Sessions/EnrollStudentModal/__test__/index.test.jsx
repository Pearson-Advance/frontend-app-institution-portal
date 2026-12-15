/* eslint-disable react/prop-types */
import React from 'react';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import { logError } from '@edx/frontend-platform/logging';
import { renderWithProviders } from 'test-utils';

import EnrollStudentModal from 'features/Sessions/EnrollStudentModal';
import * as sessionsApiModule from 'features/Sessions/data/sessionsApi';

jest.mock('@edx/frontend-platform/logging', () => ({
  logError: jest.fn(),
}));

describe('EnrollStudentModal Component', () => {
  const mockEnrollStudentInSession = jest.fn();
  const mockRetryRunEnrollment = jest.fn();

  const failedRow = (identifier, id, error = 'No seats.') => ({
    identifier,
    status: 'failed',
    error,
    run_enrollment: { id, fanout_status: 'failed', is_active: true },
  });

  const defaultProps = {
    isOpen: true,
    onClose: jest.fn(),
    sessionId: 'session-2026-101',
    sessionName: 'Cohort Fall 2026',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(sessionsApiModule, 'useEnrollStudentInSessionMutation').mockReturnValue([
      mockEnrollStudentInSession,
      { isLoading: false },
    ]);
    jest.spyOn(sessionsApiModule, 'useRetryRunEnrollmentMutation').mockReturnValue([
      mockRetryRunEnrollment,
      { isLoading: false },
    ]);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('renders modal header, session subtitle, textarea, and buttons when open', () => {
    renderWithProviders(<EnrollStudentModal {...defaultProps} />);

    expect(screen.getByRole('dialog', { name: /invite student to enroll/i })).toBeInTheDocument();
    expect(screen.getByText(/session: cohort fall 2026/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/email or username/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /cancel/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /send invite/i })).toBeInTheDocument();
  });

  test('keeps the form mounted, disables inputs and shows spinner in the button while loading', () => {
    jest.spyOn(sessionsApiModule, 'useEnrollStudentInSessionMutation').mockReturnValue([
      mockEnrollStudentInSession,
      { isLoading: true },
    ]);

    renderWithProviders(<EnrollStudentModal {...defaultProps} />);

    const textarea = screen.getByLabelText(/email or username/i);
    const submitButton = screen.getByRole('button', { name: /send invite/i });

    expect(textarea).toBeInTheDocument();
    expect(textarea).toBeDisabled();
    expect(submitButton).toBeDisabled();
    expect(screen.getByRole('button', { name: /cancel/i })).toBeDisabled();
    expect(submitButton).toContainElement(screen.getByTestId('enroll-submit-spinner'));
  });

  test('does not call the mutation when input only contains whitespace or commas', async () => {
    renderWithProviders(<EnrollStudentModal {...defaultProps} />);

    const textarea = screen.getByLabelText(/email or username/i);
    fireEvent.change(textarea, { target: { value: ' , \n ' } });
    fireEvent.submit(textarea.closest('form'));

    await waitFor(() => {
      expect(mockEnrollStudentInSession).not.toHaveBeenCalled();
    });
    expect(defaultProps.onClose).not.toHaveBeenCalled();
    expect(screen.queryByTestId('enrollment-results-feedback')).not.toBeInTheDocument();
  });

  test('handles full successful enrollment, shows toast, and closes modal', async () => {
    mockEnrollStudentInSession.mockReturnValue({
      unwrap: jest.fn().mockResolvedValue({
        results: [
          { identifier: 'student1@example.com', status: 'completed', error: null },
          { identifier: 'student2@example.com', status: 'completed', error: null },
        ],
      }),
    });

    renderWithProviders(<EnrollStudentModal {...defaultProps} />);

    const textarea = screen.getByLabelText(/email or username/i);
    fireEvent.change(textarea, {
      target: { value: 'student1@example.com\nstudent2@example.com' },
    });

    fireEvent.click(screen.getByRole('button', { name: /send invite/i }));

    await waitFor(() => {
      expect(mockEnrollStudentInSession).toHaveBeenCalledWith({
        offeringRunId: 'session-2026-101',
        data: { identifiers: 'student1@example.com, student2@example.com' },
      });
      expect(screen.getByTestId('toast-message')).toHaveTextContent(
        'Successfully enrolled: student1@example.com, student2@example.com.',
      );
      expect(defaultProps.onClose).toHaveBeenCalledTimes(1);
    });
  });

  test('switches to retry mode: lists all results, shows only the failed learners in a read-only textarea and only the Retry action', async () => {
    mockEnrollStudentInSession.mockReturnValue({
      unwrap: jest.fn().mockResolvedValue({
        results: [
          { identifier: 'ok@example.com', status: 'completed', error: null },
          failedRow('fail1@example.com', 501, 'The license reached the maximum limit of purchased seats.'),
          failedRow('fail2@example.com', 502, 'The license reached the maximum limit of purchased seats.'),
          {
            identifier: 'unknown@example',
            status: 'rejected',
            error: 'No registered user matches this username or email.',
          },
        ],
      }),
    });

    renderWithProviders(<EnrollStudentModal {...defaultProps} />);

    const textarea = screen.getByLabelText(/email or username/i);
    fireEvent.change(textarea, {
      target: { value: 'ok@example.com, fail1@example.com, fail2@example.com, unknown@example' },
    });

    fireEvent.click(screen.getByRole('button', { name: /send invite/i }));

    await waitFor(() => {
      const feedback = screen.getByTestId('enrollment-results-feedback');
      expect(feedback).toHaveTextContent('Successfully enrolled (1): ok@example.com');
      expect(feedback).toHaveTextContent(
        'The license reached the maximum limit of purchased seats. (2): fail1@example.com, fail2@example.com',
      );
      expect(feedback).toHaveTextContent(
        'No registered user matches this username or email. (1): unknown@example',
      );
    });

    expect(defaultProps.onClose).not.toHaveBeenCalled();
    expect(textarea).toHaveValue('fail1@example.com, fail2@example.com');
    expect(textarea).toHaveAttribute('readonly');
    expect(screen.getByRole('button', { name: 'Retry (2)' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /send invite/i })).not.toBeInTheDocument();
    expect(screen.getByTestId('retry-warning')).toHaveTextContent(
      'later from the session actions',
    );
  });

  test('closes the modal and shows the errors in a toast when no row can be retried', async () => {
    mockEnrollStudentInSession.mockReturnValue({
      unwrap: jest.fn().mockResolvedValue({
        results: [
          { identifier: 'ok@example.com', status: 'completed', error: null },
          {
            identifier: 'nobody@example.com',
            status: 'rejected',
            error: 'No registered user matches this username or email.',
            run_enrollment: null,
          },
          { identifier: 'waiting@example.com', status: 'pending', error: null },
        ],
      }),
    });

    renderWithProviders(<EnrollStudentModal {...defaultProps} />);

    fireEvent.change(screen.getByLabelText(/email or username/i), {
      target: { value: 'ok@example.com, nobody@example.com, waiting@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: /send invite/i }));

    await waitFor(() => {
      expect(screen.getByTestId('toast-message')).toHaveTextContent(
        'Successfully enrolled: ok@example.com. '
        + 'No registered user matches this username or email: nobody@example.com. '
        + 'Enrollment pending: waiting@example.com.',
      );
      expect(defaultProps.onClose).toHaveBeenCalledTimes(1);
    });
    expect(mockRetryRunEnrollment).not.toHaveBeenCalled();
  });

  test('retries each failed row with its run enrollment id and merges the outcomes', async () => {
    mockEnrollStudentInSession.mockReturnValue({
      unwrap: jest.fn().mockResolvedValue({
        results: [
          { identifier: 'ok@example.com', status: 'completed', error: null },
          failedRow('a@example.com', 501),
          failedRow('b@example.com', 502),
          failedRow('c@example.com', 503),
          {
            identifier: 'x@example.com',
            status: 'rejected',
            error: 'Unknown user.',
            run_enrollment: null,
          },
        ],
      }),
    });
    mockRetryRunEnrollment.mockImplementation((id) => ({
      unwrap: () => ({
        501: () => Promise.resolve({ id: 501, fanoutStatus: 'completed' }),
        502: () => Promise.resolve({ id: 502, fanoutStatus: 'failed' }),
        // eslint-disable-next-line prefer-promise-reject-errors
        503: () => Promise.reject({ status: 400, data: { detail: 'The learner was unenrolled.' } }),
      }[id]()),
    }));

    renderWithProviders(<EnrollStudentModal {...defaultProps} />);

    const textarea = screen.getByLabelText(/email or username/i);
    fireEvent.change(textarea, {
      target: { value: 'ok@example.com, a@example.com, b@example.com, c@example.com, x@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: /send invite/i }));

    fireEvent.click(await screen.findByRole('button', { name: 'Retry (3)' }));

    await waitFor(() => {
      const feedback = screen.getByTestId('enrollment-results-feedback');
      expect(feedback).toHaveTextContent('Successfully enrolled (2): ok@example.com, a@example.com');
      expect(feedback).toHaveTextContent(
        'Some classes still could not be enrolled. Please retry. (1): b@example.com',
      );
      expect(feedback).toHaveTextContent('The learner was unenrolled. (1): c@example.com');
      expect(feedback).toHaveTextContent('Unknown user. (1): x@example.com');
    });

    expect(mockRetryRunEnrollment).toHaveBeenCalledTimes(3);
    expect(mockRetryRunEnrollment).toHaveBeenCalledWith(501);
    expect(mockRetryRunEnrollment).toHaveBeenCalledWith(502);
    expect(mockRetryRunEnrollment).toHaveBeenCalledWith(503);
    expect(mockEnrollStudentInSession).toHaveBeenCalledTimes(1);
    // Only the row still failed is retryable; the 400 one has nothing left to retry.
    expect(screen.getByRole('button', { name: 'Retry (1)' })).toBeInTheDocument();
    // The textarea follows the rows that are still retryable.
    expect(textarea).toHaveValue('b@example.com');
    expect(defaultProps.onClose).not.toHaveBeenCalled();
  });

  test('closes the modal with a success toast once every failed row is retried successfully', async () => {
    mockEnrollStudentInSession.mockReturnValue({
      unwrap: jest.fn().mockResolvedValue({
        results: [
          { identifier: 'ok@example.com', status: 'completed', error: null },
          failedRow('a@example.com', 501),
        ],
      }),
    });
    mockRetryRunEnrollment.mockReturnValue({
      unwrap: jest.fn().mockResolvedValue({ id: 501, fanoutStatus: 'completed' }),
    });

    renderWithProviders(<EnrollStudentModal {...defaultProps} />);

    fireEvent.change(screen.getByLabelText(/email or username/i), {
      target: { value: 'ok@example.com, a@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: /send invite/i }));
    fireEvent.click(await screen.findByRole('button', { name: 'Retry (1)' }));

    await waitFor(() => {
      expect(screen.getByTestId('toast-message')).toHaveTextContent(
        'Successfully enrolled: ok@example.com, a@example.com.',
      );
      expect(defaultProps.onClose).toHaveBeenCalledTimes(1);
    });
  });

  test('keeps a failed row retryable when the retry request fails unexpectedly', async () => {
    mockEnrollStudentInSession.mockReturnValue({
      unwrap: jest.fn().mockResolvedValue({ results: [failedRow('a@example.com', 501)] }),
    });
    const networkError = { status: undefined, message: 'Network Error' };
    mockRetryRunEnrollment.mockReturnValue({
      unwrap: jest.fn().mockRejectedValue(networkError),
    });

    renderWithProviders(<EnrollStudentModal {...defaultProps} />);

    fireEvent.change(screen.getByLabelText(/email or username/i), { target: { value: 'a@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /send invite/i }));
    fireEvent.click(await screen.findByRole('button', { name: 'Retry (1)' }));

    await waitFor(() => {
      expect(screen.getByTestId('enrollment-results-feedback')).toHaveTextContent(
        'Network Error (1): a@example.com',
      );
    });
    expect(logError).toHaveBeenCalledWith(networkError);
    expect(screen.getByRole('button', { name: 'Retry (1)' })).toBeInTheDocument();
  });

  test('retry mode only retries the failed rows (no new bulk request)', async () => {
    mockEnrollStudentInSession.mockReturnValue({
      unwrap: jest.fn().mockResolvedValue({
        results: [
          failedRow('a@example.com', 501),
          { identifier: 'typo@example', status: 'rejected', error: 'Unknown user.' },
        ],
      }),
    });
    mockRetryRunEnrollment.mockReturnValue({
      unwrap: jest.fn().mockResolvedValue({ id: 501, fanoutStatus: 'failed' }),
    });

    renderWithProviders(<EnrollStudentModal {...defaultProps} />);

    const textarea = screen.getByLabelText(/email or username/i);
    fireEvent.change(textarea, { target: { value: 'a@example.com, typo@example' } });
    fireEvent.click(screen.getByRole('button', { name: /send invite/i }));

    await waitFor(() => expect(textarea).toHaveValue('a@example.com'));

    fireEvent.submit(textarea.closest('form'));

    await waitFor(() => expect(mockRetryRunEnrollment).toHaveBeenCalledWith(501));
    expect(mockEnrollStudentInSession).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('enrollment-results-feedback')).toHaveTextContent(
      'Unknown user. (1): typo@example',
    );
  });

  test.each([
    ['non_field_errors', { non_field_errors: ['Session is closed.'] }, 'Session is closed.'],
    ['field-level errors', { identifiers: ['This field is required.'] }, 'identifiers: This field is required.'],
    ['plain-string data', 'Internal server error', 'Internal server error'],
    ['an HTML error page', '<!DOCTYPE html><html><body><h1>Not Found</h1></body></html>', 'An error occurred while attempting to enroll the student.'],
    ['no usable data (generic fallback)', undefined, 'An error occurred while attempting to enroll the student.'],
  ])('shows the API error message for %s', async (_label, data, expectedMessage) => {
    mockEnrollStudentInSession.mockReturnValue({
      unwrap: jest.fn().mockRejectedValue({ status: 400, data }),
    });

    renderWithProviders(<EnrollStudentModal {...defaultProps} />);

    fireEvent.change(screen.getByLabelText(/email or username/i), { target: { value: 'learner1' } });
    fireEvent.click(screen.getByRole('button', { name: /send invite/i }));

    await waitFor(() => {
      expect(screen.getByTestId('toast-message')).toHaveTextContent(expectedMessage);
    });
  });

  test('closes the modal and shows the error toast when the bulk request fails', async () => {
    const apiError = {
      status: 400,
      data: { detail: 'The Offering Run is not fully set up yet.' },
    };

    mockEnrollStudentInSession.mockReturnValue({
      unwrap: jest.fn().mockRejectedValue(apiError),
    });

    renderWithProviders(<EnrollStudentModal {...defaultProps} />);

    const textarea = screen.getByLabelText(/email or username/i);
    fireEvent.change(textarea, { target: { value: 'learner1' } });

    fireEvent.click(screen.getByRole('button', { name: /send invite/i }));

    await waitFor(() => {
      expect(logError).toHaveBeenCalledWith(apiError);
      expect(screen.getByTestId('toast-message')).toHaveTextContent(
        'The Offering Run is not fully set up yet.',
      );
    });

    expect(defaultProps.onClose).toHaveBeenCalledTimes(1);
  });

  test('calls onClose when clicking the Cancel button', () => {
    renderWithProviders(<EnrollStudentModal {...defaultProps} />);

    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));

    expect(defaultProps.onClose).toHaveBeenCalled();
  });
});

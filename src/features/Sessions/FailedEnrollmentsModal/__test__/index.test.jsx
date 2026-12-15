import React from 'react';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import { logError } from '@edx/frontend-platform/logging';
import { renderWithProviders } from 'test-utils';

import FailedEnrollmentsModal from 'features/Sessions/FailedEnrollmentsModal';
import * as sessionsApiModule from 'features/Sessions/data/sessionsApi';

jest.mock('@edx/frontend-platform/logging', () => ({
  logError: jest.fn(),
}));

describe('FailedEnrollmentsModal', () => {
  const mockRetryRunEnrollment = jest.fn();
  const enrollments = [
    {
      id: 51, username: 'luis', email: 'luis@example.com', fanoutStatus: 'failed',
    },
    {
      id: 52, username: 'ana', email: 'ana@example.com', fanoutStatus: 'failed',
    },
  ];

  const defaultProps = {
    isOpen: true,
    onClose: jest.fn(),
    sessionId: 42,
    sessionName: 'Cohort Fall 2026',
    onShowToast: jest.fn(),
  };

  const mockQuery = (overrides = {}) => {
    jest.spyOn(sessionsApiModule, 'useGetFailedRunEnrollmentsQuery').mockReturnValue({
      data: { results: enrollments, count: enrollments.length },
      isFetching: false,
      isError: false,
      ...overrides,
    });
  };

  const retryResolvesWith = (byId) => {
    mockRetryRunEnrollment.mockImplementation((id) => ({ unwrap: () => byId[id]() }));
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockQuery();
    jest.spyOn(sessionsApiModule, 'useRetryRunEnrollmentMutation').mockReturnValue([
      mockRetryRunEnrollment,
      { isLoading: false },
    ]);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('lists the failed enrollments of the session with username and email', () => {
    renderWithProviders(<FailedEnrollmentsModal {...defaultProps} />);

    expect(sessionsApiModule.useGetFailedRunEnrollmentsQuery).toHaveBeenCalledWith(
      { offeringRunId: 42 },
      { skip: false },
    );
    expect(screen.getByText(/session: cohort fall 2026/i)).toBeInTheDocument();
    expect(screen.getByTestId('failed-enrollment-51')).toHaveTextContent('luis');
    expect(screen.getByTestId('failed-enrollment-51')).toHaveTextContent('luis@example.com');
    expect(screen.getByTestId('failed-enrollment-52')).toHaveTextContent('ana@example.com');
    expect(screen.getByRole('button', { name: 'Retry all (2)' })).toBeInTheDocument();
  });

  test('skips the query while closed', () => {
    renderWithProviders(<FailedEnrollmentsModal {...defaultProps} isOpen={false} />);

    expect(sessionsApiModule.useGetFailedRunEnrollmentsQuery).toHaveBeenCalledWith(
      { offeringRunId: 42 },
      { skip: true },
    );
  });

  test('shows an empty state when there are no failed enrollments', () => {
    mockQuery({ data: { results: [], count: 0 } });

    renderWithProviders(<FailedEnrollmentsModal {...defaultProps} />);

    expect(screen.getByTestId('failed-enrollments-empty')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /retry all/i })).not.toBeInTheDocument();
  });

  test('shows an error when the list cannot be loaded', () => {
    mockQuery({ data: undefined, isError: true });

    renderWithProviders(<FailedEnrollmentsModal {...defaultProps} />);

    expect(screen.getByTestId('failed-enrollments-error')).toBeInTheDocument();
  });

  test('retries all enrollments and closes when every one completes', async () => {
    retryResolvesWith({
      51: () => Promise.resolve({ id: 51, fanoutStatus: 'completed' }),
      52: () => Promise.resolve({ id: 52, fanoutStatus: 'completed' }),
    });

    renderWithProviders(<FailedEnrollmentsModal {...defaultProps} />);
    fireEvent.click(screen.getByRole('button', { name: 'Retry all (2)' }));

    await waitFor(() => {
      expect(defaultProps.onShowToast).toHaveBeenCalledWith(
        'Enrollment completed for luis@example.com, ana@example.com.',
      );
      expect(defaultProps.onClose).toHaveBeenCalledTimes(1);
    });
    expect(mockRetryRunEnrollment).toHaveBeenCalledWith(51);
    expect(mockRetryRunEnrollment).toHaveBeenCalledWith(52);
  });

  test('keeps the modal open and shows the error of each enrollment that did not complete', async () => {
    const badRequest = { status: 400, data: { detail: 'The session is not active.' } };
    retryResolvesWith({
      51: () => Promise.resolve({ id: 51, fanoutStatus: 'failed' }),
      52: () => Promise.reject(badRequest),
    });

    renderWithProviders(<FailedEnrollmentsModal {...defaultProps} />);
    fireEvent.click(screen.getByRole('button', { name: 'Retry all (2)' }));

    await waitFor(() => {
      expect(screen.getByTestId('failed-enrollment-51')).toHaveTextContent(
        'Some classes still could not be enrolled. Please retry.',
      );
      expect(screen.getByTestId('failed-enrollment-52')).toHaveTextContent('The session is not active.');
    });
    expect(logError).toHaveBeenCalledWith(badRequest);
    expect(defaultProps.onShowToast).toHaveBeenCalledWith(
      '0 enrollment(s) completed, 2 could not be completed: luis@example.com, ana@example.com.',
    );
    expect(defaultProps.onClose).not.toHaveBeenCalled();
  });

  test('retries a single enrollment from its row without closing the modal', async () => {
    retryResolvesWith({ 52: () => Promise.resolve({ id: 52, fanoutStatus: 'completed' }) });

    renderWithProviders(<FailedEnrollmentsModal {...defaultProps} />);
    const row = screen.getByTestId('failed-enrollment-52');
    fireEvent.click(row.querySelector('button'));

    await waitFor(() => {
      expect(defaultProps.onShowToast).toHaveBeenCalledWith('Enrollment completed for ana@example.com.');
    });
    expect(mockRetryRunEnrollment).toHaveBeenCalledTimes(1);
    expect(mockRetryRunEnrollment).toHaveBeenCalledWith(52);
    expect(defaultProps.onClose).not.toHaveBeenCalled();
  });
});

import React from 'react';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import { logError } from '@edx/frontend-platform/logging';
import { renderWithProviders } from 'test-utils';

import UnenrollStudentModal from 'features/Sessions/UnenrollStudentModal';
import * as sessionsApiModule from 'features/Sessions/data/sessionsApi';

jest.mock('@edx/frontend-platform/logging', () => ({
  logError: jest.fn(),
}));

describe('UnenrollStudentModal', () => {
  const mockUnenroll = jest.fn();
  const enrollment = { id: 41, username: 'jdoe', email: 'jdoe@example.com' };

  const defaultProps = {
    isOpen: true,
    onClose: jest.fn(),
    enrollment,
    sessionName: 'Cohort Fall 2026',
    onShowToast: jest.fn(),
  };

  const unenrollRejectsWith = (error) => {
    mockUnenroll.mockReturnValue({ unwrap: () => Promise.reject(error) });
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockUnenroll.mockReturnValue({ unwrap: () => Promise.resolve({ id: 41, isActive: false }) });
    jest.spyOn(sessionsApiModule, 'useUnenrollRunEnrollmentMutation').mockReturnValue([
      mockUnenroll,
      { isLoading: false },
    ]);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('renders nothing without an enrollment', () => {
    renderWithProviders(<UnenrollStudentModal {...defaultProps} enrollment={null} />);

    expect(screen.queryByText('Unenroll student')).not.toBeInTheDocument();
  });

  test('asks to confirm the unenrollment of the learner', () => {
    renderWithProviders(<UnenrollStudentModal {...defaultProps} />);

    expect(screen.getByText('Session: Cohort Fall 2026')).toBeInTheDocument();
    expect(screen.getByText(/jdoe will be unenrolled from every class/)).toBeInTheDocument();
  });

  test('unenrolls the learner, shows a toast and closes', async () => {
    renderWithProviders(<UnenrollStudentModal {...defaultProps} />);

    fireEvent.click(screen.getByRole('button', { name: 'Unenroll' }));

    await waitFor(() => expect(defaultProps.onClose).toHaveBeenCalled());
    expect(mockUnenroll).toHaveBeenCalledWith(41);
    expect(defaultProps.onShowToast).toHaveBeenCalledWith('jdoe was unenrolled from the session.');
  });

  test('lists the classes with launched labs on a conflict and keeps the modal open', async () => {
    unenrollRejectsWith({
      status: 409,
      data: {
        detail: 'The learner launched a lab.',
        code: 'unenroll_offering_run_conflict',
        classesWithLaunchedLabs: [{
          classId: 'ccx-v1:1',
          className: 'Class A',
          courseName: 'Course A',
          studentName: 'John Doe',
          studentEmail: 'jdoe@example.com',
          labType: 'LTI',
        }],
      },
    });
    renderWithProviders(<UnenrollStudentModal {...defaultProps} />);

    fireEvent.click(screen.getByRole('button', { name: 'Unenroll' }));

    const table = await screen.findByTestId('unenroll-blocking-classes');
    expect(table).toHaveTextContent('Class A');
    expect(table).toHaveTextContent('Course A');
    expect(table).toHaveTextContent('LTI');
    expect(screen.getByText(/launched a lab in the following classes/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Unenroll again' })).toBeInTheDocument();
    expect(defaultProps.onClose).not.toHaveBeenCalled();
    expect(logError).toHaveBeenCalled();
  });

  test('explains a partial result when the unenrollment is incomplete', async () => {
    unenrollRejectsWith({
      status: 409,
      data: {
        detail: 'A class blocked the unenrollment.',
        code: 'unenroll_offering_run_incomplete',
        runEnrollment: { id: 41, fanoutStatus: 'failed' },
      },
    });
    renderWithProviders(<UnenrollStudentModal {...defaultProps} />);

    fireEvent.click(screen.getByRole('button', { name: 'Unenroll' }));

    expect(await screen.findByText(/unenrolled from some classes only/)).toBeInTheDocument();
    expect(screen.getByText('A class blocked the unenrollment.')).toBeInTheDocument();
    expect(screen.queryByTestId('unenroll-blocking-classes')).not.toBeInTheDocument();
  });

  test('unenrolling again after clearing the classes completes it', async () => {
    unenrollRejectsWith({ status: 409, data: { code: 'unenroll_offering_run_conflict' } });
    renderWithProviders(<UnenrollStudentModal {...defaultProps} />);

    fireEvent.click(screen.getByRole('button', { name: 'Unenroll' }));
    await screen.findByTestId('unenroll-blocked');

    mockUnenroll.mockReturnValue({ unwrap: () => Promise.resolve({ id: 41 }) });
    fireEvent.click(screen.getByRole('button', { name: 'Unenroll again' }));

    await waitFor(() => expect(defaultProps.onClose).toHaveBeenCalled());
    expect(mockUnenroll).toHaveBeenCalledTimes(2);
  });

  test('shows the API error in a toast for other failures', async () => {
    unenrollRejectsWith({ status: 404, data: { detail: 'Not found.' } });
    renderWithProviders(<UnenrollStudentModal {...defaultProps} />);

    fireEvent.click(screen.getByRole('button', { name: 'Unenroll' }));

    await waitFor(() => expect(defaultProps.onShowToast).toHaveBeenCalledWith('Not found.'));
    expect(defaultProps.onClose).toHaveBeenCalled();
  });
});

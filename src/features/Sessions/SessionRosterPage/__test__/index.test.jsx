/* eslint-disable react/prop-types */
import React from 'react';
import {
  render, screen, fireEvent, waitFor,
} from '@testing-library/react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';

import {
  useGetSessionDetailQuery,
  useGetSessionEnrollmentsQuery,
  useGetFailedRunEnrollmentsQuery,
  useDeleteSessionMutation,
} from 'features/Sessions/data/sessionsApi';
import { useInstitutionIdQueryParam } from 'hooks';
import { useRetrySession } from 'features/Sessions/hooks';

import SessionRosterPage from 'features/Sessions/SessionRosterPage';

jest.mock('react-router-dom', () => ({
  useParams: jest.fn(),
  useNavigate: jest.fn(),
  useSearchParams: jest.fn(),
}));

jest.mock('react-redux', () => ({
  useSelector: jest.fn(),
}));

jest.mock('hooks', () => ({
  useInstitutionIdQueryParam: jest.fn(),
}));

jest.mock('helpers', () => ({
  formatUTCDate: jest.fn((date) => `formatted-${date}`),
}));

jest.mock('@edx/frontend-platform/logging', () => ({
  logError: jest.fn(),
}));

jest.mock('features/Sessions/data/sessionsApi', () => ({
  useGetSessionDetailQuery: jest.fn(),
  useGetSessionEnrollmentsQuery: jest.fn(),
  useGetFailedRunEnrollmentsQuery: jest.fn(),
  useDeleteSessionMutation: jest.fn(),
}));

jest.mock('@openedx/paragon', () => ({
  ...jest.requireActual('@openedx/paragon'),
  Toast: ({ show, children }) => (show ? <div data-testid="session-roster-toast">{children}</div> : null),
  Pagination: ({ pageCount, onPageSelect }) => (
    <button type="button" data-testid="pagination" onClick={() => onPageSelect(2)}>
      Pages: {pageCount}
    </button>
  ),
}));

jest.mock('features/Main/LinkWithQuery', () => function MockLink({ to, children, className }) {
  return <a href={to} className={className} data-testid="back-link">{children}</a>;
});

jest.mock('features/Sessions/hooks', () => ({
  useEditSession: jest.fn(({ onShowToast, onClose }) => ({
    handleSubmit: () => {
      onShowToast('Session updated successfully.');
      onClose();
    },
    isLoading: false,
  })),
  useRetrySession: jest.fn(() => ({ handleRetry: jest.fn(), isLoading: false })),
}));

jest.mock('features/Sessions/AddSessionModal', () => function MockAddSessionModal({
  isOpen, onSubmit, sessionData,
}) {
  return isOpen ? (
    <div data-testid="edit-session-modal">
      <span data-testid="modal-session-name">{sessionData.sessionName}</span>
      <button onClick={() => onSubmit({})} type="button">Save Edit Modal</button>
    </div>
  ) : null;
});

jest.mock('features/Sessions/EnrollStudentModal', () => function MockEnrollStudentModal({
  isOpen, onClose, sessionId,
}) {
  return isOpen ? (
    <div data-testid="enroll-student-modal">
      <span>Enroll in {sessionId}</span>
      <button onClick={onClose} type="button">Close Enroll Modal</button>
    </div>
  ) : null;
});

jest.mock('features/Sessions/FailedEnrollmentsModal', () => function MockFailedEnrollmentsModal({ isOpen }) {
  return isOpen ? <div data-testid="failed-enrollments-modal" /> : null;
});

jest.mock('features/Sessions/UnenrollStudentModal', () => function MockUnenrollStudentModal({
  isOpen, enrollment, onClose,
}) {
  return isOpen ? (
    <div data-testid="unenroll-student-modal">
      <span>Unenroll {enrollment.username}</span>
      <button onClick={onClose} type="button">Close Unenroll Modal</button>
    </div>
  ) : null;
});

jest.mock('features/Common/DeleteModal', () => function MockDeleteModal({ isOpen, handleDelete }) {
  return isOpen ? (
    <div data-testid="delete-modal">
      <button onClick={handleDelete} type="button">Confirm Delete</button>
    </div>
  ) : null;
});

jest.mock('features/Sessions/SessionRosterTable', () => function MockSessionRosterTable({
  data, count, isLoading, onUnenroll,
}) {
  return (
    <div data-testid="session-roster-table">
      <button type="button" onClick={() => onUnenroll(data[0])}>Unenroll first</button>
      <span data-testid="table-loading">{String(isLoading)}</span>
      <span data-testid="table-count">{count}</span>
      <span data-testid="table-items-length">{data.length}</span>
    </div>
  );
});

describe('SessionRosterPage', () => {
  const mockNavigate = jest.fn();
  const mockAddQueryParam = jest.fn((path) => `${path}#inst-1`);
  const mockDeleteSession = jest.fn();
  const mockRefetchEnrollments = jest.fn();

  const mockSessionData = {
    id: 8,
    name: 'Spring 2026 Cohort',
    offeringName: 'Fullstack Certificate',
    studentsEnrolled: 2,
    classes: [{ id: 1 }, { id: 2 }, { id: 3 }],
    startDate: '2026-03-01T00:00:00Z',
    endDate: '2026-06-30T00:00:00Z',
  };

  const mockEnrollments = {
    count: 2,
    numPages: 1,
    results: [
      { id: 41, username: 'jdoe', fanoutStatus: 'completed' },
      { id: 40, username: 'mlopez', fanoutStatus: 'failed' },
    ],
  };

  beforeEach(() => {
    jest.clearAllMocks();
    useNavigate.mockReturnValue(mockNavigate);
    useSearchParams.mockReturnValue([new URLSearchParams()]);
    useParams.mockReturnValue({ sessionId: '8' });
    useInstitutionIdQueryParam.mockReturnValue(mockAddQueryParam);
    useSelector.mockReturnValue({ id: 'inst-1' });
    useGetSessionDetailQuery.mockReturnValue({ data: mockSessionData });
    useGetFailedRunEnrollmentsQuery.mockReturnValue({ data: { results: [], count: 0 } });
    useGetSessionEnrollmentsQuery.mockReturnValue({
      data: mockEnrollments,
      isFetching: false,
      isError: false,
      refetch: mockRefetchEnrollments,
    });
    mockDeleteSession.mockReturnValue({ unwrap: () => Promise.resolve({}) });
    useDeleteSessionMutation.mockReturnValue([mockDeleteSession, { isLoading: false }]);
  });

  test('renders the session info panel', () => {
    const { container } = render(<SessionRosterPage />);

    expect(screen.getByText('Session: Spring 2026 Cohort')).toBeInTheDocument();
    expect(screen.getByText('Program: Fullstack Certificate')).toBeInTheDocument();
    expect(screen.getByText('Start Date: formatted-2026-03-01T00:00:00Z')).toBeInTheDocument();

    const cardValues = container.querySelectorAll('.card-container .value');
    expect(cardValues[0]).toHaveTextContent('2');
    expect(cardValues[1]).toHaveTextContent('3');
    expect(screen.getByTestId('back-link')).toHaveAttribute('href', '/sessions');
  });

  test('back link returns to the program when opened from it', () => {
    useSearchParams.mockReturnValue([new URLSearchParams('programId=42')]);

    render(<SessionRosterPage />);

    expect(screen.getByTestId('back-link')).toHaveAttribute('href', '/programs/42');
  });

  test('requests the roster of the session and passes it to the table', () => {
    render(<SessionRosterPage />);

    expect(useGetSessionEnrollmentsQuery).toHaveBeenCalledWith(
      { offeringRunId: '8', page: 1 },
      { skip: false },
    );
    expect(screen.getByTestId('table-count')).toHaveTextContent('2');
    expect(screen.getByTestId('table-items-length')).toHaveTextContent('2');
    expect(screen.queryByTestId('pagination')).not.toBeInTheDocument();
  });

  test('paginates the roster when there is more than one page', () => {
    useGetSessionEnrollmentsQuery.mockReturnValue({
      data: { ...mockEnrollments, numPages: 3 },
      isFetching: false,
      isError: false,
      refetch: mockRefetchEnrollments,
    });

    render(<SessionRosterPage />);
    fireEvent.click(screen.getByTestId('pagination'));

    expect(useGetSessionEnrollmentsQuery).toHaveBeenLastCalledWith(
      { offeringRunId: '8', page: 2 },
      { skip: false },
    );
  });

  test('shows an error with a retry button when the roster cannot be loaded', () => {
    useGetSessionEnrollmentsQuery.mockReturnValue({
      data: undefined,
      isFetching: false,
      isError: true,
      refetch: mockRefetchEnrollments,
    });

    render(<SessionRosterPage />);

    expect(screen.getByTestId('session-roster-error')).toBeInTheDocument();
    expect(screen.queryByTestId('session-roster-table')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('Try again'));
    expect(mockRefetchEnrollments).toHaveBeenCalled();
  });

  test('"Invite students" opens the enroll modal for the session', () => {
    render(<SessionRosterPage />);

    fireEvent.click(screen.getByText('Invite students'));

    expect(screen.getByText('Enroll in 8')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Close Enroll Modal'));
    expect(screen.queryByTestId('enroll-student-modal')).not.toBeInTheDocument();
  });

  test('"Edit session" opens the edit modal and reports the result', () => {
    render(<SessionRosterPage />);

    fireEvent.click(screen.getByTestId('session-actions'));
    fireEvent.click(screen.getByText('Edit session'));

    expect(screen.getByTestId('modal-session-name')).toHaveTextContent('Spring 2026 Cohort');

    fireEvent.click(screen.getByText('Save Edit Modal'));

    expect(screen.getByTestId('session-roster-toast')).toHaveTextContent('Session updated successfully.');
    expect(screen.queryByTestId('edit-session-modal')).not.toBeInTheDocument();
  });

  test('"View classes" navigates to the class list of the session', () => {
    useSearchParams.mockReturnValue([new URLSearchParams('programId=42')]);

    render(<SessionRosterPage />);

    fireEvent.click(screen.getByTestId('session-actions'));
    fireEvent.click(screen.getByText('View classes'));

    expect(mockNavigate).toHaveBeenCalledWith('/sessions/8/classes?programId=42#inst-1');
  });

  test('"Delete session" deletes it and goes back', async () => {
    render(<SessionRosterPage />);

    fireEvent.click(screen.getByTestId('session-actions'));
    fireEvent.click(screen.getByText('Delete session'));
    fireEvent.click(screen.getByText('Confirm Delete'));

    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/sessions#inst-1'));
    expect(mockDeleteSession).toHaveBeenCalledWith('8');
  });

  test('shows the API error when the session cannot be deleted', async () => {
    const conflict = Object.assign(new Error('Conflict'), {
      status: 409, data: { detail: 'A learner launched a lab.' },
    });
    mockDeleteSession.mockReturnValue({ unwrap: () => Promise.reject(conflict) });

    render(<SessionRosterPage />);

    fireEvent.click(screen.getByTestId('session-actions'));
    fireEvent.click(screen.getByText('Delete session'));
    fireEvent.click(screen.getByText('Confirm Delete'));

    expect(await screen.findByTestId('session-roster-toast')).toBeInTheDocument();
    expect(mockNavigate).not.toHaveBeenCalledWith('/sessions#inst-1');
    expect(screen.queryByTestId('delete-modal')).not.toBeInTheDocument();
  });

  test('shows the retry creation alert for a creation_failed session', () => {
    const handleRetry = jest.fn();
    useRetrySession.mockReturnValue({ handleRetry, isLoading: false });
    useGetSessionDetailQuery.mockReturnValue({ data: { ...mockSessionData, status: 'creation_failed' } });

    render(<SessionRosterPage />);

    expect(screen.getByTestId('session-creation-failed-alert')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Retry creation'));
    expect(handleRetry).toHaveBeenCalled();
  });

  test('shows the failed enrollments alert and opens its modal', () => {
    useGetFailedRunEnrollmentsQuery.mockReturnValue({ data: { results: [{ id: 1 }], count: 1 } });

    render(<SessionRosterPage />);

    expect(screen.getByTestId('session-failed-enrollments-alert')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Retry enrollments'));
    expect(screen.getByTestId('failed-enrollments-modal')).toBeInTheDocument();
  });

  test('"Unenroll student" opens the unenroll modal for that enrollment', () => {
    render(<SessionRosterPage />);

    expect(screen.queryByTestId('unenroll-student-modal')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Unenroll first'));
    expect(screen.getByText('Unenroll jdoe')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Close Unenroll Modal'));
    expect(screen.queryByTestId('unenroll-student-modal')).not.toBeInTheDocument();
  });

  test('redirects to programs when the institution changes', () => {
    const { rerender } = render(<SessionRosterPage />);

    useSelector.mockReturnValue({ id: 'inst-2' });
    rerender(<SessionRosterPage />);

    expect(mockNavigate).toHaveBeenCalledWith('/programs#inst-1');
  });
});

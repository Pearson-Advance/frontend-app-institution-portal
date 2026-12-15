/* eslint-disable react/prop-types */
import React from 'react';
import {
  render, screen, fireEvent, within,
} from '@testing-library/react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';

import {
  useGetSessionDetailQuery,
  useGetSessionClassesQuery,
  useGetFailedRunEnrollmentsQuery,
} from 'features/Sessions/data/sessionsApi';
import { useInstitutionIdQueryParam } from 'hooks';
import { useEditSession, useRetrySession } from 'features/Sessions/hooks';

import SessionDetailPage from 'features/Sessions/SessionDetailPage';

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

jest.mock('features/Sessions/data/sessionsApi', () => ({
  useGetSessionDetailQuery: jest.fn(),
  useGetSessionClassesQuery: jest.fn(),
  useGetFailedRunEnrollmentsQuery: jest.fn(),
}));

jest.mock('@openedx/paragon', () => ({
  ...jest.requireActual('@openedx/paragon'),
  Toast: ({ show, children }) => (show ? <div data-testid="session-detail-toast">{children}</div> : null),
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
  isOpen, onClose, onSubmit, sessionData, isEditing,
}) {
  return isOpen ? (
    <div data-testid="edit-session-modal">
      <span data-testid="modal-is-editing">{String(isEditing)}</span>
      <span data-testid="modal-session-id">{sessionData.sessionId}</span>
      <span data-testid="modal-session-name">{sessionData.sessionName}</span>
      <span data-testid="modal-session-start">{sessionData.startDate}</span>
      <button onClick={() => onSubmit({ sessionName: 'Renamed', startDate: '2026-04-15' })} type="button">
        Save Edit Modal
      </button>
      <button onClick={onClose} type="button">Close Edit Modal</button>
    </div>
  ) : null;
});

jest.mock('features/Sessions/EnrollStudentModal', () => function MockEnrollStudentModal({
  isOpen, onClose, sessionId, sessionName,
}) {
  return isOpen ? (
    <div data-testid="enroll-student-modal">
      <span>Enroll Modal Active</span>
      <span>Session ID: {sessionId}</span>
      <span>Session Name: {sessionName}</span>
      <button onClick={onClose} type="button">Close Enroll Modal</button>
    </div>
  ) : null;
});

jest.mock('features/Sessions/FailedEnrollmentsModal', () => function MockFailedEnrollmentsModal({
  isOpen, onClose, sessionId,
}) {
  return isOpen ? (
    <div data-testid="failed-enrollments-modal">
      <span>Failed Modal Session ID: {sessionId}</span>
      <button onClick={onClose} type="button">Close Failed Modal</button>
    </div>
  ) : null;
});

jest.mock('features/Sessions/SessionDetailTable', () => function MockSessionDetailTable({ data, count, isLoading }) {
  return (
    <div data-testid="session-detail-table">
      <span data-testid="table-loading">{String(isLoading)}</span>
      <span data-testid="table-count">{count}</span>
      <span data-testid="table-items-length">{data.length}</span>
    </div>
  );
});

describe('SessionDetailPage Component', () => {
  const mockNavigate = jest.fn();
  const mockAddQueryParam = jest.fn((path) => `${path}?institutionId=inst-1`);

  const mockSessionData = {
    id: 'session-2026',
    name: 'Spring 2026 Cohort',
    offeringName: 'Fullstack Certificate',
    studentsEnrolled: 25,
    classes: [
      { id: 1, courseId: 'cls-1', ccxId: 'ccx-1' },
      { id: 2, courseId: 'cls-2', ccxId: 'ccx-2' },
    ],
    startDate: '2026-03-01T00:00:00Z',
    endDate: '2026-06-30T00:00:00Z',
  };

  const mockRefetchClasses = jest.fn();
  const mockSessionClasses = {
    count: 3,
    results: [
      { classId: 'ccx-1', className: 'Class 1' },
      { classId: 'ccx-2', className: 'Class 2' },
      { classId: 'ccx-3', className: 'Class 3' },
    ],
  };

  beforeEach(() => {
    jest.clearAllMocks();
    useNavigate.mockReturnValue(mockNavigate);
    useSearchParams.mockReturnValue([new URLSearchParams()]);
    useParams.mockReturnValue({ sessionId: encodeURIComponent('session-2026') });
    useInstitutionIdQueryParam.mockReturnValue(mockAddQueryParam);
    useSelector.mockReturnValue({ id: 'inst-1' });

    useGetSessionDetailQuery.mockReturnValue({
      data: mockSessionData,
      isLoading: false,
    });
    useGetFailedRunEnrollmentsQuery.mockReturnValue({ data: { results: [], count: 0 } });
    useGetSessionClassesQuery.mockReturnValue({
      data: mockSessionClasses,
      isFetching: false,
      isError: false,
      refetch: mockRefetchClasses,
    });
  });

  test('renders session header, dates and stats cards correctly', () => {
    const { container } = render(<SessionDetailPage />);

    expect(screen.getByText('Session: Spring 2026 Cohort')).toBeInTheDocument();
    expect(screen.getByText('Program: Fullstack Certificate')).toBeInTheDocument();
    expect(screen.getByText('Start Date: formatted-2026-03-01T00:00:00Z')).toBeInTheDocument();
    expect(screen.getByText('End Date: formatted-2026-06-30T00:00:00Z')).toBeInTheDocument();

    const cardValues = container.querySelectorAll('.card-container .value');
    expect(cardValues[0]).toHaveTextContent('25');
    expect(cardValues[1]).toHaveTextContent('2');

    expect(screen.getByTestId('back-link')).toHaveAttribute('href', '/sessions');
  });

  test('back link returns to the sessions table when opened without a program', () => {
    render(<SessionDetailPage />);

    expect(screen.getByTestId('back-link')).toHaveAttribute('href', '/sessions');
  });

  test('back link returns to the program detail page when opened from a program', () => {
    useSearchParams.mockReturnValue([new URLSearchParams('programId=42')]);

    render(<SessionDetailPage />);

    expect(screen.getByTestId('back-link')).toHaveAttribute('href', '/programs/42');
  });

  test('omits start and end date labels if they are null', () => {
    useGetSessionDetailQuery.mockReturnValue({
      data: {
        ...mockSessionData,
        startDate: null,
        endDate: null,
      },
      isLoading: false,
    });

    render(<SessionDetailPage />);

    expect(screen.queryByText(/Start Date:/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/End Date:/i)).not.toBeInTheDocument();
  });

  test('feeds SessionDetailTable from the session classes query', () => {
    useGetSessionClassesQuery.mockReturnValue({
      data: mockSessionClasses,
      isFetching: true,
      isError: false,
      refetch: mockRefetchClasses,
    });

    render(<SessionDetailPage />);

    expect(useGetSessionClassesQuery).toHaveBeenCalledWith(
      { sessionId: 'session-2026', institutionId: 'inst-1' },
      expect.objectContaining({ skip: false, refetchOnMountOrArgChange: true }),
    );
    expect(screen.getByTestId('table-loading')).toHaveTextContent('true');
    expect(screen.getByTestId('table-count')).toHaveTextContent('3');
    expect(screen.getByTestId('table-items-length')).toHaveTextContent('3');
  });

  test('skips the session classes query until an institution is selected', () => {
    useSelector.mockReturnValue(undefined);

    render(<SessionDetailPage />);

    expect(useGetSessionClassesQuery).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ skip: true }),
    );
  });

  test('shows an error with a retry action when the classes cannot be loaded', () => {
    useGetSessionClassesQuery.mockReturnValue({
      data: undefined,
      isFetching: false,
      isError: true,
      refetch: mockRefetchClasses,
    });

    render(<SessionDetailPage />);

    expect(screen.queryByTestId('session-detail-table')).not.toBeInTheDocument();
    expect(screen.getByText('The classes of this session could not be loaded.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(mockRefetchClasses).toHaveBeenCalled();
  });

  test('handles opening and closing the Enroll Student modal', () => {
    render(<SessionDetailPage />);

    const enrollBtn = screen.getByRole('button', { name: /enroll student/i });
    expect(screen.queryByTestId('enroll-student-modal')).not.toBeInTheDocument();

    fireEvent.click(enrollBtn);
    expect(screen.getByTestId('enroll-student-modal')).toBeInTheDocument();
    expect(screen.getByText('Session ID: session-2026')).toBeInTheDocument();
    expect(screen.getByText('Session Name: Spring 2026 Cohort')).toBeInTheDocument();

    const closeBtn = screen.getByRole('button', { name: /close enroll modal/i });
    fireEvent.click(closeBtn);
    expect(screen.queryByTestId('enroll-student-modal')).not.toBeInTheDocument();
  });

  test('handles opening and closing the Edit Session modal', () => {
    render(<SessionDetailPage />);

    const editBtn = screen.getByRole('button', { name: /edit session/i });
    expect(screen.queryByTestId('edit-session-modal')).not.toBeInTheDocument();

    fireEvent.click(editBtn);

    const editModal = screen.getByTestId('edit-session-modal');
    expect(editModal).toBeInTheDocument();
    expect(within(editModal).getByTestId('modal-is-editing')).toHaveTextContent('true');
    expect(within(editModal).getByTestId('modal-session-id')).toHaveTextContent('session-2026');
    expect(within(editModal).getByTestId('modal-session-name')).toHaveTextContent('Spring 2026 Cohort');
    expect(within(editModal).getByTestId('modal-session-start')).toHaveTextContent('2026-03-01T00:00:00Z');

    const closeBtn = screen.getByRole('button', { name: /close edit modal/i });
    fireEvent.click(closeBtn);
    expect(screen.queryByTestId('edit-session-modal')).not.toBeInTheDocument();
  });

  test('submits the edit through useEditSession, shows the toast and closes the modal', () => {
    render(<SessionDetailPage />);

    expect(useEditSession).toHaveBeenCalledWith(expect.objectContaining({ sessionId: 'session-2026' }));

    fireEvent.click(screen.getByRole('button', { name: /edit session/i }));
    fireEvent.click(screen.getByRole('button', { name: /save edit modal/i }));

    expect(screen.getByTestId('session-detail-toast')).toHaveTextContent('Session updated successfully.');
    expect(screen.queryByTestId('edit-session-modal')).not.toBeInTheDocument();
  });

  test('does not show the retry alert for an active session', () => {
    render(<SessionDetailPage />);

    expect(screen.queryByTestId('session-creation-failed-alert')).not.toBeInTheDocument();
  });

  test('shows the retry alert for a creation_failed session and retries on click', () => {
    const mockHandleRetry = jest.fn();
    useRetrySession.mockReturnValue({ handleRetry: mockHandleRetry, isLoading: false });
    useGetSessionDetailQuery.mockReturnValue({
      data: { ...mockSessionData, status: 'creation_failed' },
      isLoading: false,
    });

    render(<SessionDetailPage />);

    expect(useRetrySession).toHaveBeenCalledWith(expect.objectContaining({ sessionId: 'session-2026' }));
    expect(screen.getByTestId('session-creation-failed-alert')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /retry creation/i }));

    expect(mockHandleRetry).toHaveBeenCalled();
  });

  test('disables the retry button while retrying', () => {
    useRetrySession.mockReturnValue({ handleRetry: jest.fn(), isLoading: true });
    useGetSessionDetailQuery.mockReturnValue({
      data: { ...mockSessionData, status: 'creation_failed' },
      isLoading: false,
    });

    render(<SessionDetailPage />);

    expect(screen.getByRole('button', { name: /retrying/i })).toBeDisabled();
  });

  test('does not show the incomplete enrollments alert when there are none', () => {
    render(<SessionDetailPage />);

    expect(useGetFailedRunEnrollmentsQuery).toHaveBeenCalledWith(
      { offeringRunId: 'session-2026' },
      { skip: false },
    );
    expect(screen.queryByTestId('session-failed-enrollments-alert')).not.toBeInTheDocument();
  });

  test('shows the incomplete enrollments alert and opens the failed enrollments modal', () => {
    useGetFailedRunEnrollmentsQuery.mockReturnValue({
      data: { results: [{ id: 51 }, { id: 52 }], count: 2 },
    });

    render(<SessionDetailPage />);

    expect(screen.getByTestId('session-failed-enrollments-alert')).toHaveTextContent(
      '2 learner(s) with an incomplete enrollment',
    );

    fireEvent.click(screen.getByRole('button', { name: /retry enrollments/i }));
    expect(screen.getByTestId('failed-enrollments-modal')).toHaveTextContent(
      'Failed Modal Session ID: session-2026',
    );

    fireEvent.click(screen.getByRole('button', { name: /close failed modal/i }));
    expect(screen.queryByTestId('failed-enrollments-modal')).not.toBeInTheDocument();
  });

  test('redirects to /programs when selected institution changes', () => {
    const { rerender } = render(<SessionDetailPage />);

    expect(mockNavigate).not.toHaveBeenCalled();

    useSelector.mockReturnValue({ id: 'inst-2' });
    rerender(<SessionDetailPage />);

    expect(mockAddQueryParam).toHaveBeenCalledWith('/programs');
    expect(mockNavigate).toHaveBeenCalledWith('/programs?institutionId=inst-1');
  });
});

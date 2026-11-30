/* eslint-disable react/prop-types, func-names */
import React from 'react';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import { renderWithProviders } from 'test-utils';
import * as sessionsApiModule from 'features/Sessions/data/sessionsApi';
import { columns } from '../columns';

jest.mock('@edx/frontend-platform/logging', () => ({
  logError: jest.fn(),
}));

jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useParams: () => ({ programId: 'program-123' }),
}));

jest.mock('features/Sessions/AddSessionModal', () => function ({
  isOpen, onClose, onSubmit, sessionData,
}) {
  return isOpen ? (
    <div data-testid="add-session-modal">
      <span>Edit Modal for {sessionData?.sessionName}</span>
      <button
        onClick={() => onSubmit({ sessionName: '  Renamed session  ', startDate: '2026-04-15' })}
        type="button"
      >
        Save Edit Modal
      </button>
      <button onClick={onClose} type="button">Close Edit Modal</button>
    </div>
  ) : null;
});

jest.mock('features/Sessions/EnrollStudentModal', () => function ({ isOpen, onClose, sessionName }) {
  return isOpen ? (
    <div data-testid="enroll-student-modal">
      <span>Enroll Modal for {sessionName}</span>
      <button onClick={onClose} type="button">Close Enroll Modal</button>
    </div>
  ) : null;
});

jest.mock('features/Common/DeleteModal', () => function ({
  isOpen,
  onClose,
  handleDelete,
  isLoading,
}) {
  return isOpen ? (
    <div data-testid="delete-modal">
      <span>Delete Modal</span>
      <button onClick={handleDelete} disabled={isLoading} type="button">Confirm Delete</button>
      <button onClick={onClose} type="button">Cancel Delete</button>
    </div>
  ) : null;
});

jest.mock('features/Main/LinkWithQuery', () => function ({ to, children, className }) {
  return (
    <a href={to} className={className} data-testid="link-with-query">
      {children}
    </a>
  );
});

jest.mock('helpers', () => ({
  ...jest.requireActual('helpers'),
  formatUTCDate: jest.fn((date, formatStr) => {
    if (!date) { return null; }
    return formatStr === 'MM/dd/yy' ? '03/01/26' : `${date}T00:00:00Z`;
  }),
}));

describe('ProgramDetailTable Columns Configuration', () => {
  const mockRowData = {
    original: {
      id: 'session-2026-spring',
      name: 'Spring 2026 Cohort',
      startDate: '2026-03-01T00:00:00Z',
      endDate: '2026-06-30T00:00:00Z',
      studentsEnrolled: 22,
      instructors: ['Dr. Jane Doe', 'Prof. Alan Turing'],
    },
    values: {
      name: 'Spring 2026 Cohort',
      studentsEnrolled: 22,
      startDate: '2026-03-01T00:00:00Z',
      endDate: '2026-06-30T00:00:00Z',
      instructors: ['Dr. Jane Doe', 'Prof. Alan Turing'],
    },
  };

  const mockDeleteSession = jest.fn();
  const mockUpdateSession = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();

    jest.spyOn(sessionsApiModule, 'useDeleteSessionMutation').mockReturnValue([
      mockDeleteSession,
      { isLoading: false },
    ]);
    jest.spyOn(sessionsApiModule, 'useUpdateSessionMutation').mockReturnValue([
      mockUpdateSession,
      { isLoading: false },
    ]);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('renders Session Name cell with LinkWithQuery', () => {
    const sessionNameColumn = columns.find((col) => col.accessor === 'name');
    const CellComponent = sessionNameColumn.Cell;

    renderWithProviders(<CellComponent row={mockRowData} />);

    const linkElement = screen.getByTestId('link-with-query');
    expect(linkElement).toBeInTheDocument();
    expect(linkElement).toHaveTextContent('Spring 2026 Cohort');
    expect(linkElement).toHaveAttribute('href', '/sessions/session-2026-spring?programId=program-123');
  });

  test('renders Instructors list when instructors exist', () => {
    const instructorColumn = columns.find((col) => col.accessor === 'instructors');
    const CellComponent = instructorColumn.Cell;

    renderWithProviders(<CellComponent row={mockRowData} />);

    expect(screen.getByText('Dr. Jane Doe')).toBeInTheDocument();
    expect(screen.getByText('Prof. Alan Turing')).toBeInTheDocument();
  });

  test('renders "Unassigned" badge in Instructors cell when no instructors are assigned', () => {
    const instructorColumn = columns.find((col) => col.accessor === 'instructors');
    const CellComponent = instructorColumn.Cell;

    const rowWithoutInstructors = {
      ...mockRowData,
      original: { ...mockRowData.original, instructors: [] },
      values: { ...mockRowData.values, instructors: [] },
    };

    renderWithProviders(<CellComponent row={rowWithoutInstructors} />);

    const unassignedBadge = screen.getByText('Unassigned');
    expect(unassignedBadge).toBeInTheDocument();
    expect(unassignedBadge).toHaveClass('text-danger');
  });

  test('renders Students Enrolled count', () => {
    const studentsColumn = columns.find((col) => col.accessor === 'studentsEnrolled');
    const CellComponent = studentsColumn.Cell;

    renderWithProviders(<CellComponent row={mockRowData} />);

    expect(screen.getByText('22')).toBeInTheDocument();
  });

  test('renders formatted Start Date and End Date', () => {
    const startDateColumn = columns.find((col) => col.accessor === 'startDate');
    const endDateColumn = columns.find((col) => col.accessor === 'endDate');

    const StartCell = startDateColumn.Cell;
    const EndCell = endDateColumn.Cell;

    renderWithProviders(<StartCell row={mockRowData} />);
    renderWithProviders(<EndCell row={mockRowData} />);

    expect(screen.getAllByText('03/01/26')).toHaveLength(2);
  });

  const openEditModalFromDropdown = () => {
    const ActionsCell = columns.find((col) => col.accessor === 'actions').Cell;
    renderWithProviders(<ActionsCell row={mockRowData} />);

    fireEvent.click(screen.getByTestId('dropdown-action'));
    fireEvent.click(screen.getByText('Edit session'));
  };

  test('opens the edit modal with the session data', () => {
    openEditModalFromDropdown();

    expect(screen.getByText('Edit Modal for Spring 2026 Cohort')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /close edit modal/i }));
    expect(screen.queryByTestId('add-session-modal')).not.toBeInTheDocument();
  });

  test('updates only name and start date, then closes the modal and shows a toast', async () => {
    mockUpdateSession.mockReturnValue({ unwrap: jest.fn().mockResolvedValue({}) });

    openEditModalFromDropdown();
    fireEvent.click(screen.getByRole('button', { name: /save edit modal/i }));

    await waitFor(() => {
      expect(mockUpdateSession).toHaveBeenCalledWith({
        sessionId: 'session-2026-spring',
        data: { name: 'Renamed session', start_date: '2026-04-15T00:00:00Z' },
      });
      expect(screen.getByText('Session updated successfully.')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('add-session-modal')).not.toBeInTheDocument();
  });

  test('closes the edit modal and shows the API error when the update fails', async () => {
    mockUpdateSession.mockReturnValue({
      unwrap: jest.fn().mockRejectedValue({
        status: 400,
        data: { name: ['This Institution already has a Run with that name for this Offering.'] },
      }),
    });

    openEditModalFromDropdown();
    fireEvent.click(screen.getByRole('button', { name: /save edit modal/i }));

    await waitFor(() => {
      expect(screen.getByText(
        'Session could not be updated: This Institution already has a Run with that name for this Offering.',
      )).toBeInTheDocument();
    });
    expect(screen.queryByTestId('add-session-modal')).not.toBeInTheDocument();
  });

  test('opens and closes EnrollStudentModal from action dropdown', async () => {
    const actionsColumn = columns.find((col) => col.accessor === 'actions');
    const ActionsCell = actionsColumn.Cell;

    renderWithProviders(<ActionsCell row={mockRowData} />);

    const dropdownToggle = screen.getByTestId('dropdown-action');
    fireEvent.click(dropdownToggle);

    const enrollOption = screen.getByText('Enroll student');
    fireEvent.click(enrollOption);

    expect(screen.getByTestId('enroll-student-modal')).toBeInTheDocument();

    const closeBtn = screen.getByRole('button', { name: /close enroll modal/i });
    fireEvent.click(closeBtn);

    expect(screen.queryByTestId('enroll-student-modal')).not.toBeInTheDocument();
  });

  test('handles successful session deletion and shows success Toast', async () => {
    mockDeleteSession.mockReturnValue({ unwrap: jest.fn().mockResolvedValue({}) });

    const actionsColumn = columns.find((col) => col.accessor === 'actions');
    const ActionsCell = actionsColumn.Cell;

    renderWithProviders(<ActionsCell row={mockRowData} />);

    const dropdownToggle = screen.getByTestId('dropdown-action');
    fireEvent.click(dropdownToggle);

    const deleteOption = screen.getByText('Delete session');
    fireEvent.click(deleteOption);

    expect(screen.getByTestId('delete-modal')).toBeInTheDocument();

    const confirmDeleteBtn = screen.getByRole('button', { name: /confirm delete/i });
    fireEvent.click(confirmDeleteBtn);

    await waitFor(() => {
      expect(mockDeleteSession).toHaveBeenCalledWith('session-2026-spring');
      expect(screen.getByText('Session deleted successfully.')).toBeInTheDocument();
    });
  });

  test('shows the conflict message when the session has launched labs (409)', async () => {
    mockDeleteSession.mockReturnValue({
      unwrap: jest.fn().mockRejectedValue({
        status: 409,
        data: {
          detail: 'Cannot delete this session because some students have launched labs.',
          students_with_active_labs: ['learner@example.com'],
        },
      }),
    });

    const ActionsCell = columns.find((col) => col.accessor === 'actions').Cell;
    renderWithProviders(<ActionsCell row={mockRowData} />);

    fireEvent.click(screen.getByTestId('dropdown-action'));
    fireEvent.click(screen.getByText('Delete session'));
    fireEvent.click(screen.getByRole('button', { name: /confirm delete/i }));

    await waitFor(() => {
      expect(screen.getByText(
        'Cannot delete this session because some students have launched labs.',
      )).toBeInTheDocument();
    });
    expect(screen.queryByTestId('delete-modal')).not.toBeInTheDocument();
  });

  test('handles session deletion failure and shows error Toast', async () => {
    const mockError = { message: 'Failed to delete session due to network error' };
    mockDeleteSession.mockReturnValue({ unwrap: jest.fn().mockRejectedValue(mockError) });

    const actionsColumn = columns.find((col) => col.accessor === 'actions');
    const ActionsCell = actionsColumn.Cell;

    renderWithProviders(<ActionsCell row={mockRowData} />);

    const dropdownToggle = screen.getByTestId('dropdown-action');
    fireEvent.click(dropdownToggle);

    const deleteOption = screen.getByText('Delete session');
    fireEvent.click(deleteOption);

    const confirmDeleteBtn = screen.getByRole('button', { name: /confirm delete/i });
    fireEvent.click(confirmDeleteBtn);

    await waitFor(() => {
      expect(mockDeleteSession).toHaveBeenCalledWith('session-2026-spring');
      expect(screen.getByText('Failed to delete session due to network error')).toBeInTheDocument();
    });
  });
});

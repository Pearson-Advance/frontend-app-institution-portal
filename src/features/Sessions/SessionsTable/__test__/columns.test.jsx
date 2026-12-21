/* eslint-disable react/prop-types */
import React from 'react';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import { logError } from '@edx/frontend-platform/logging';
import { renderWithProviders } from 'test-utils';
import * as sessionsApiModule from 'features/Sessions/data/sessionsApi';
import { getColumns } from 'features/Sessions/SessionsTable/columns';

const mockNavigate = jest.fn();

jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => mockNavigate,
}));

jest.mock('@edx/frontend-platform/logging', () => ({
  logError: jest.fn(),
}));

jest.mock('helpers', () => ({
  ...jest.requireActual('helpers'),
  formatUTCDate: jest.fn((date) => `formatted-${date}`),
}));

jest.mock('features/Main/LinkWithQuery', () => function MockLinkWithQuery({ to, children, className }) {
  return <a href={to} className={className}>{children}</a>;
});

jest.mock('features/Common/DeleteModal', () => function MockDeleteModal({
  isOpen,
  onClose,
  handleDelete,
  isLoading,
  title,
  textModal,
}) {
  return isOpen ? (
    <div data-testid="mock-delete-modal">
      <span>{title}</span>
      <span>{textModal}</span>
      <span data-testid="modal-loading">{String(isLoading)}</span>
      <button onClick={handleDelete} type="button">Confirm Delete</button>
      <button onClick={onClose} type="button">Cancel Delete</button>
    </div>
  ) : null;
});

jest.mock('features/Sessions/AddSessionModal', () => function MockAddSessionModal({
  isOpen,
  onClose,
  onSubmit,
  sessionData,
  isEditing,
}) {
  return isOpen ? (
    <div data-testid="mock-edit-session-modal">
      <span>{`Editing (${isEditing}) ${sessionData.sessionId}: ${sessionData.sessionName} (${sessionData.startDate})`}</span>
      <button onClick={() => onSubmit({ sessionName: ' Renamed ', startDate: '2026-04-15' })} type="button">Save Edit</button>
      <button onClick={onClose} type="button">Cancel Edit</button>
    </div>
  ) : null;
});

jest.mock('features/Sessions/EnrollStudentModal', () => function MockEnrollStudentModal({
  isOpen,
  onClose,
  sessionId,
  sessionName,
}) {
  return isOpen ? (
    <div data-testid="mock-enroll-modal">
      <span>{`Enrolling in ${sessionId}: ${sessionName}`}</span>
      <button onClick={onClose} type="button">Close Enroll</button>
    </div>
  ) : null;
});

jest.mock('react-paragon-topaz', () => ({
  Badge: ({ children, variant }) => (
    <span data-testid="mock-badge" data-variant={variant}>
      {children}
    </span>
  ),
}));

describe('Sessions Table columns', () => {
  const mockDeleteSession = jest.fn();
  const mockUpdateSession = jest.fn();
  const mockRetrySession = jest.fn();
  const mockOnShowToast = jest.fn();

  const mockRowData = {
    id: 'session-123',
    name: 'Spring 2026 Cohort',
    offeringId: 10,
    offeringName: 'CS Certificate',
    instructors: ['Dr. Jane Doe', 'Prof. Alan Turing'],
    classesCount: 3,
    studentsEnrolled: 22,
    startDate: '2026-03-01',
    endDate: '2026-06-30',
    hidden: false,
  };

  const preloadedState = {
    main: {
      selectedInstitution: { id: 1, name: 'Institution 1' },
    },
  };

  const createCellProps = (customData = {}) => {
    const data = { ...mockRowData, ...customData };
    return {
      row: {
        original: data,
        values: {
          name: data.name,
          offeringName: data.offeringName,
          instructors: data.instructors,
          classesCount: data.classesCount,
          studentsEnrolled: data.studentsEnrolled,
          startDate: data.startDate,
          endDate: data.endDate,
          hidden: data.hidden,
        },
      },
    };
  };

  const renderCell = (columnHeaderOrAccessor, props) => {
    const cols = getColumns(mockOnShowToast);
    const column = cols.find(
      (col) => col.Header === columnHeaderOrAccessor || col.accessor === columnHeaderOrAccessor,
    );
    const CellComponent = column.Cell;

    return renderWithProviders(<CellComponent {...props} />, { preloadedState });
  };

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
    jest.spyOn(sessionsApiModule, 'useRetrySessionMutation').mockReturnValue([
      mockRetrySession,
      { isLoading: false },
    ]);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('Actions Column', () => {
    test('renders "Edit session", "Enroll students" and "View classes"', () => {
      renderCell('actions', createCellProps());

      const dropdownBtn = screen.getByTestId('dropdown-action');
      expect(dropdownBtn).toBeInTheDocument();
      fireEvent.click(dropdownBtn);

      expect(screen.getByText('Edit session')).toBeInTheDocument();
      expect(screen.getByText('Enroll students')).toBeInTheDocument();
      expect(screen.getByText('View classes')).toBeInTheDocument();
    });

    test('"View classes" navigates to the class list of the session', () => {
      renderCell('actions', createCellProps());

      fireEvent.click(screen.getByTestId('dropdown-action'));
      fireEvent.click(screen.getByText('View classes'));

      expect(mockNavigate).toHaveBeenCalledWith(
        expect.stringContaining('/sessions/session-123/classes'),
      );
    });

    test('opens the EnrollStudentModal for the row session and closes it', () => {
      renderCell('actions', createCellProps());

      expect(screen.queryByTestId('mock-enroll-modal')).not.toBeInTheDocument();

      fireEvent.click(screen.getByTestId('dropdown-action'));
      fireEvent.click(screen.getByText('Enroll students'));

      expect(screen.getByText('Enrolling in session-123: Spring 2026 Cohort')).toBeInTheDocument();

      fireEvent.click(screen.getByText('Close Enroll'));
      expect(screen.queryByTestId('mock-enroll-modal')).not.toBeInTheDocument();
    });

    test('renders "Hide session" when hidden is false, and "Show session" when hidden is true', () => {
      const { unmount } = renderCell('actions', createCellProps({ hidden: false }));
      fireEvent.click(screen.getByTestId('dropdown-action'));
      expect(screen.getByText('Hide session')).toBeInTheDocument();

      unmount();

      renderCell('actions', createCellProps({ hidden: true }));
      fireEvent.click(screen.getByTestId('dropdown-action'));
      expect(screen.getByText('Show session')).toBeInTheDocument();
    });

    test('toggles session visibility successfully and triggers toast callback', async () => {
      mockUpdateSession.mockReturnValue({
        unwrap: jest.fn().mockResolvedValue({}),
      });

      renderCell('actions', createCellProps({ hidden: false }));

      fireEvent.click(screen.getByTestId('dropdown-action'));
      fireEvent.click(screen.getByText('Hide session'));

      await waitFor(() => {
        expect(mockUpdateSession).toHaveBeenCalledWith({
          sessionId: 'session-123',
          data: { hidden: true },
        });
        expect(mockOnShowToast).toHaveBeenCalledWith('Session hidden successfully.');
      });
    });

    test('shows a hidden session and triggers toast callback', async () => {
      mockUpdateSession.mockReturnValue({
        unwrap: jest.fn().mockResolvedValue({}),
      });

      renderCell('actions', createCellProps({ hidden: true }));

      fireEvent.click(screen.getByTestId('dropdown-action'));
      fireEvent.click(screen.getByText('Show session'));

      await waitFor(() => {
        expect(mockUpdateSession).toHaveBeenCalledWith({
          sessionId: 'session-123',
          data: { hidden: false },
        });
        expect(mockOnShowToast).toHaveBeenCalledWith('Session is now visible.');
      });
    });

    test('shows the API error when the visibility update fails', async () => {
      const apiError = { status: 403, data: { detail: 'You do not have permission.' } };
      mockUpdateSession.mockReturnValue({
        unwrap: jest.fn().mockRejectedValue(apiError),
      });

      renderCell('actions', createCellProps({ hidden: false }));

      fireEvent.click(screen.getByTestId('dropdown-action'));
      fireEvent.click(screen.getByText('Hide session'));

      await waitFor(() => {
        expect(logError).toHaveBeenCalledWith(apiError);
        expect(mockOnShowToast).toHaveBeenCalledWith('You do not have permission.');
      });
    });

    test('opens the session modal in edit mode with the row session and closes it', () => {
      renderCell('actions', createCellProps());

      expect(screen.queryByTestId('mock-edit-session-modal')).not.toBeInTheDocument();

      fireEvent.click(screen.getByTestId('dropdown-action'));
      fireEvent.click(screen.getByText('Edit session'));

      expect(screen.getByText('Editing (true) session-123: Spring 2026 Cohort (2026-03-01)')).toBeInTheDocument();

      fireEvent.click(screen.getByText('Cancel Edit'));
      expect(screen.queryByTestId('mock-edit-session-modal')).not.toBeInTheDocument();
    });

    test('updates the session from the edit modal and triggers toast callback', async () => {
      mockUpdateSession.mockReturnValue({
        unwrap: jest.fn().mockResolvedValue({}),
      });

      renderCell('actions', createCellProps());

      fireEvent.click(screen.getByTestId('dropdown-action'));
      fireEvent.click(screen.getByText('Edit session'));
      fireEvent.click(screen.getByText('Save Edit'));

      await waitFor(() => {
        expect(mockUpdateSession).toHaveBeenCalledWith({
          sessionId: 'session-123',
          data: { name: 'Renamed', start_date: 'formatted-2026-04-15' },
        });
        expect(mockOnShowToast).toHaveBeenCalledWith('Session updated successfully.');
      });
      expect(screen.queryByTestId('mock-edit-session-modal')).not.toBeInTheDocument();
    });

    test('does not render "Retry creation" for an active session', () => {
      renderCell('actions', createCellProps({ status: 'active' }));
      fireEvent.click(screen.getByTestId('dropdown-action'));

      expect(screen.queryByText('Retry creation')).not.toBeInTheDocument();
    });

    test('retries a creation_failed session and triggers toast callback', async () => {
      mockRetrySession.mockReturnValue({ unwrap: jest.fn().mockResolvedValue({ status: 'active' }) });

      renderCell('actions', createCellProps({ status: 'creation_failed' }));
      fireEvent.click(screen.getByTestId('dropdown-action'));
      fireEvent.click(screen.getByText('Retry creation'));

      await waitFor(() => {
        expect(mockRetrySession).toHaveBeenCalledWith('session-123');
        expect(mockOnShowToast).toHaveBeenCalledWith('Session created successfully.');
      });
    });

    test('opens and closes the DeleteModal', () => {
      renderCell('actions', createCellProps());

      expect(screen.queryByTestId('mock-delete-modal')).not.toBeInTheDocument();

      fireEvent.click(screen.getByTestId('dropdown-action'));
      fireEvent.click(screen.getByText('Delete session'));

      expect(screen.getByTestId('mock-delete-modal')).toBeInTheDocument();

      fireEvent.click(screen.getByText('Cancel Delete'));
      expect(screen.queryByTestId('mock-delete-modal')).not.toBeInTheDocument();
    });

    test('deletes session successfully and triggers success toast callback', async () => {
      mockDeleteSession.mockReturnValue({
        unwrap: jest.fn().mockResolvedValue({}),
      });

      renderCell('actions', createCellProps());

      fireEvent.click(screen.getByTestId('dropdown-action'));
      fireEvent.click(screen.getByText('Delete session'));

      fireEvent.click(screen.getByText('Confirm Delete'));

      await waitFor(() => {
        expect(mockDeleteSession).toHaveBeenCalledWith(mockRowData.id);
        expect(mockOnShowToast).toHaveBeenCalledWith('Session deleted successfully.');
      });

      expect(screen.queryByTestId('mock-delete-modal')).not.toBeInTheDocument();
    });

    test('handles delete failure, logs error, and triggers failure toast callback', async () => {
      const errorObj = { message: 'Network Error' };
      mockDeleteSession.mockReturnValue({
        unwrap: jest.fn().mockRejectedValue(errorObj),
      });

      renderCell('actions', createCellProps());

      fireEvent.click(screen.getByTestId('dropdown-action'));
      fireEvent.click(screen.getByText('Delete session'));

      fireEvent.click(screen.getByText('Confirm Delete'));

      await waitFor(() => {
        expect(logError).toHaveBeenCalledWith(errorObj);
        expect(mockOnShowToast).toHaveBeenCalledWith('Network Error');
      });

      expect(screen.queryByTestId('mock-delete-modal')).not.toBeInTheDocument();
    });
  });

  describe('Data Columns', () => {
    test('renders Session Name and Program Name correctly', () => {
      const { unmount } = renderCell('Session', createCellProps());
      expect(screen.getByText(mockRowData.name)).toBeInTheDocument();

      unmount();

      renderCell('Program', createCellProps());
      expect(screen.getByText(mockRowData.offeringName)).toBeInTheDocument();
    });

    test('renders Session Name as a link to the session detail view', () => {
      renderCell('Session', createCellProps());

      const link = screen.getByText(mockRowData.name).closest('a');
      expect(link).toHaveAttribute(
        'href',
        `/sessions/${encodeURIComponent(mockRowData.id)}`,
      );
    });

    test('renders a "Creation failed" badge next to the name of a creation_failed session', () => {
      renderCell('name', createCellProps({ status: 'creation_failed' }));
      expect(screen.getByText('Spring 2026 Cohort')).toBeInTheDocument();
      expect(screen.getByText('Creation failed')).toBeInTheDocument();
    });

    test('does not render the "Creation failed" badge next to the name of an active session', () => {
      renderCell('name', createCellProps({ status: 'active' }));
      expect(screen.queryByText('Creation failed')).not.toBeInTheDocument();
    });

    test('renders fallback "-" for empty Program Name', () => {
      renderCell('Program', createCellProps({ offeringName: null }));
      expect(screen.getByText('-')).toBeInTheDocument();
    });

    describe('Instructors Column', () => {
      test('renders comma-separated instructors when assigned', () => {
        renderCell('Instructors', createCellProps());
        expect(screen.getByText('Dr. Jane Doe, Prof. Alan Turing')).toBeInTheDocument();
      });

      test('renders "Unassigned" badge when instructors list is empty', () => {
        renderCell('Instructors', createCellProps({ instructors: [] }));

        const badge = screen.getByTestId('mock-badge');
        expect(badge).toHaveTextContent('Unassigned');
        expect(badge).toHaveAttribute('data-variant', 'danger');
      });
    });

    describe('Classes & Students Columns', () => {
      test('renders numeric values for Classes and Students Enrolled', () => {
        const { unmount } = renderCell('Classes', createCellProps());
        expect(screen.getByText('3')).toBeInTheDocument();
        unmount();

        renderCell('Students Enrolled', createCellProps());
        expect(screen.getByText('22')).toBeInTheDocument();
      });

      test('renders fallback 0 when classesCount or studentsEnrolled is null', () => {
        const { unmount } = renderCell('Classes', createCellProps({ classesCount: null }));
        expect(screen.getByText('0')).toBeInTheDocument();
        unmount();

        renderCell('Students Enrolled', createCellProps({ studentsEnrolled: null }));
        expect(screen.getByText('0')).toBeInTheDocument();
      });
    });

    describe('Dates Columns', () => {
      test('renders formatted Start Date and End Date', () => {
        const { unmount } = renderCell('Start Date', createCellProps());
        expect(screen.getByText(`formatted-${mockRowData.startDate}`)).toBeInTheDocument();
        unmount();

        renderCell('End Date', createCellProps());
        expect(screen.getByText(`formatted-${mockRowData.endDate}`)).toBeInTheDocument();
      });

      test('renders fallback "-" when Start Date is null or undefined', () => {
        renderCell('Start Date', createCellProps({ startDate: null }));
        expect(screen.getByText('-')).toBeInTheDocument();
      });

      test('renders fallback "-" when End Date is null or undefined', () => {
        renderCell('End Date', createCellProps({ endDate: null }));
        expect(screen.getByText('-')).toBeInTheDocument();
      });
    });

    describe('Status Column', () => {
      test('renders "Visible" when hidden is false', () => {
        renderCell('Status', createCellProps({ hidden: false }));
        expect(screen.getByText('Visible')).toBeInTheDocument();
      });

      test('renders "Hidden" when hidden is true', () => {
        renderCell('Status', createCellProps({ hidden: true }));
        expect(screen.getByText('Hidden')).toBeInTheDocument();
      });
    });
  });
});

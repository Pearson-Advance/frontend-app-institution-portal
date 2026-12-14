/* eslint-disable react/prop-types */
import React from 'react';
import {
  screen, fireEvent, waitFor,
} from '@testing-library/react';
import { getConfig } from '@edx/frontend-platform';
import { renderWithProviders } from 'test-utils';
import { setAssignStaffRole } from 'helpers';
import { downloadGradebookCsv } from 'features/Classes/data/thunks';
import { getColumns } from 'features/Sessions/SessionDetailTable/columns';

jest.mock('@edx/frontend-platform', () => ({
  ...jest.requireActual('@edx/frontend-platform'),
  getConfig: jest.fn(),
}));

jest.mock('helpers', () => ({
  ...jest.requireActual('helpers'),
  formatUTCDate: jest.fn((date) => `formatted-${date}`),
  formatInstructorsWithStatus: jest.fn((instructors) => instructors?.map((i) => i.name) || []),
  setAssignStaffRole: jest.fn(),
}));

jest.mock('features/Classes/data/thunks', () => ({
  ...jest.requireActual('features/Classes/data/thunks'),
  downloadGradebookCsv: jest.fn(),
}));

jest.mock('features/Courses/AddClass', () => function MockAddClass({
  isOpen, isEditing, onClose, courseInfo,
}) {
  return isOpen ? (
    <div data-testid="add-class-modal">
      AddClass Modal (isEditing: {String(isEditing)})
      <span data-testid="add-class-min">{courseInfo.minStudents}</span>
      <button type="button" onClick={onClose}>Close AddClass</button>
    </div>
  ) : null;
});

jest.mock('features/Main/LinkWithQuery', () => function MockLinkWithQuery({ to, children, className }) {
  return <a href={to} className={className}>{children}</a>;
});

describe('SessionDetailTable columns', () => {
  const mockRowData = {
    classId: 'class-123',
    className: 'CS101 - Section A',
    masterCourseId: 'course-v1:EdX+CS101',
    masterCourseName: 'Intro to CS Master',
    minStudentsAllowed: 10,
    maxStudents: 30,
    numberOfStudents: 20,
    startDate: '2026-03-01',
    endDate: '2026-06-30',
    instructorsWithStatus: [
      { name: 'Dr. Jane Doe', status: 'assigned' },
      { name: 'Prof. Alan Turing', status: 'assigned' },
    ],
  };

  const createCellProps = (columnAccessor, customData = {}) => {
    const data = { ...mockRowData, ...customData };
    return {
      row: {
        original: data,
        values: {
          className: data.className,
          masterCourseName: data.masterCourseName,
          minStudentsAllowed: data.minStudentsAllowed,
          maxStudents: data.maxStudents,
          numberOfStudents: data.numberOfStudents,
          startDate: data.startDate,
          endDate: data.endDate,
        },
      },
    };
  };

  const onClassUpdated = jest.fn();
  const onShowToast = jest.fn();
  const config = {
    LEARNING_MICROFRONTEND_URL: 'http://learning.test',
    GRADEBOOK_MICROFRONTEND_URL: 'http://gradebook.test',
    LMS_BASE_URL: 'http://lms.test',
  };

  const renderCell = (columnHeader, props) => {
    const columns = getColumns({ sessionId: 'session-2026-spring', onClassUpdated, onShowToast });
    const column = columns.find((col) => col.Header === columnHeader || col.accessor === columnHeader);
    const CellComponent = column.Cell;

    return renderWithProviders(<CellComponent {...props} />);
  };

  const openMenu = (customData = {}) => {
    renderCell('', createCellProps('actions', customData));
    fireEvent.click(screen.getByTestId('dropdown-action'));
  };

  beforeEach(() => {
    jest.clearAllMocks();
    getConfig.mockReturnValue(config);
    jest.spyOn(window, 'open').mockImplementation(() => null);
  });

  afterEach(() => {
    window.open.mockRestore();
  });

  describe('Actions Column', () => {
    test('renders dropdown button and handles opening "Edit Class" modal', () => {
      const props = createCellProps('actions');
      renderCell('', props);

      const dropdownBtn = screen.getByTestId('dropdown-action');
      expect(dropdownBtn).toBeInTheDocument();

      fireEvent.click(dropdownBtn);

      const editOption = screen.getByText('Edit class');
      const manageOption = screen.getByText('Manage Instructors');

      expect(editOption).toBeInTheDocument();
      expect(manageOption).toBeInTheDocument();

      fireEvent.click(editOption);
      expect(screen.getByTestId('add-class-modal')).toBeInTheDocument();
      expect(screen.getByTestId('add-class-min')).toHaveTextContent('10');
    });

    test('reloads the session classes when the Edit Class modal closes', () => {
      onClassUpdated.mockClear();
      renderCell('', createCellProps('actions'));

      fireEvent.click(screen.getByTestId('dropdown-action'));
      fireEvent.click(screen.getByText('Edit class'));
      fireEvent.click(screen.getByText('Close AddClass'));

      expect(onClassUpdated).toHaveBeenCalledTimes(1);
      expect(screen.queryByTestId('add-class-modal')).not.toBeInTheDocument();
    });

    test('renders correct link path for Manage Instructors option', () => {
      const props = createCellProps('actions');
      renderCell('', props);

      const dropdownBtn = screen.getByTestId('dropdown-action');
      fireEvent.click(dropdownBtn);

      const manageLink = screen.getByText('Manage Instructors').closest('a');
      expect(manageLink).toHaveAttribute(
        'href',
        `/manage-instructors/${encodeURIComponent(mockRowData.masterCourseId)}/${encodeURIComponent(mockRowData.classId)}`,
      );
    });
  });

  describe('Class shortcuts', () => {
    test('renders the class actions in the expected order', () => {
      openMenu();

      const labels = Array.from(document.querySelectorAll('.dropdown-item'))
        .map((item) => item.textContent.trim());

      expect(labels).toEqual([
        'Edit class',
        'Manage Instructors',
        'View class content',
        'Gradebook',
        'Download gradebook',
        'Schedule',
      ]);
    });

    test('"View class content" assigns the staff role and opens the class home', () => {
      openMenu();
      fireEvent.click(screen.getByText('View class content'));

      expect(setAssignStaffRole).toHaveBeenCalledWith(
        `${config.LEARNING_MICROFRONTEND_URL}/course/${mockRowData.classId}/home`,
        mockRowData.classId,
      );
    });

    test('"Gradebook" opens the gradebook MFE in a new tab', () => {
      openMenu();
      fireEvent.click(screen.getByText('Gradebook'));

      expect(window.open).toHaveBeenCalledWith(
        `${config.GRADEBOOK_MICROFRONTEND_URL}/gradebook/${mockRowData.classId}`,
        '_blank',
        'noopener,noreferrer',
      );
    });

    test('"Gradebook" falls back to the LMS when the gradebook MFE is not configured', () => {
      getConfig.mockReturnValue({ ...config, GRADEBOOK_MICROFRONTEND_URL: undefined });
      openMenu();
      fireEvent.click(screen.getByText('Gradebook'));

      expect(window.open).toHaveBeenCalledWith(
        `${config.LMS_BASE_URL}/gradebook/${mockRowData.classId}`,
        '_blank',
        'noopener,noreferrer',
      );
    });

    test('"Schedule" opens the CCX coach dashboard and keeps CCX ids intact', () => {
      const ccxId = 'ccx-v1:demo+CS101+2026+ccx@1';
      openMenu({ classId: ccxId });
      fireEvent.click(screen.getByText('Schedule'));

      expect(window.open).toHaveBeenCalledWith(
        `${config.LMS_BASE_URL}/courses/${ccxId}/ccx_coach`,
        '_blank',
        'noopener,noreferrer',
      );
    });

    test('"Download gradebook" dispatches the export, disables itself while running and ignores repeated clicks', async () => {
      let resolveDownload;
      downloadGradebookCsv.mockImplementation(() => () => new Promise((resolve) => {
        resolveDownload = resolve;
      }));

      openMenu();
      fireEvent.click(screen.getByTestId('download-gradebook-action'));

      expect(downloadGradebookCsv).toHaveBeenCalledWith(mockRowData.classId, onShowToast);
      await waitFor(() => {
        expect(screen.getByTestId('download-gradebook-action')).toHaveTextContent('Downloading gradebook…');
      });
      expect(screen.getByTestId('download-gradebook-action')).toHaveAttribute('aria-disabled', 'true');

      fireEvent.click(screen.getByTestId('download-gradebook-action'));
      expect(downloadGradebookCsv).toHaveBeenCalledTimes(1);

      resolveDownload();
      await waitFor(() => {
        expect(screen.getByTestId('download-gradebook-action')).toHaveTextContent('Download gradebook');
      });
    });
  });

  describe('Data Columns', () => {
    test('renders Class Name and Course Name correctly', () => {
      const classNameProps = createCellProps('className');
      renderCell('Class Name', classNameProps);
      expect(screen.getByText(mockRowData.className)).toBeInTheDocument();

      const courseNameProps = createCellProps('masterCourseName');
      renderCell('Course Name', courseNameProps);
      expect(screen.getByText(mockRowData.masterCourseName)).toBeInTheDocument();
    });

    test('renders Class Name as a link to the session class detail view', () => {
      const classNameProps = createCellProps('className');
      renderCell('Class Name', classNameProps);

      const link = screen.getByText(mockRowData.className).closest('a');
      expect(link).toHaveAttribute(
        'href',
        `/sessions/${encodeURIComponent('session-2026-spring')}/${encodeURIComponent(mockRowData.masterCourseId)}/${encodeURIComponent(mockRowData.classId)}`,
      );
    });

    test('renders instructors list when instructors are assigned', () => {
      const props = createCellProps('instructors');
      renderCell('Instructors', props);

      expect(screen.getByText('Dr. Jane Doe')).toBeInTheDocument();
      expect(screen.getByText('Prof. Alan Turing')).toBeInTheDocument();
    });

    test('renders "Unassigned" when no instructors are provided', () => {
      const props = createCellProps('instructors', { instructorsWithStatus: [] });
      renderCell('Instructors', props);

      const unassignedSpan = screen.getByText('Unassigned');
      expect(unassignedSpan).toBeInTheDocument();
      expect(unassignedSpan).toHaveClass('text-danger');
    });

    test('renders Min, Max, and Students Enrolled values', () => {
      renderCell('Min', createCellProps('minStudentsAllowed'));
      expect(screen.getByText('10')).toBeInTheDocument();

      renderCell('Max', createCellProps('maxStudents'));
      expect(screen.getByText('30')).toBeInTheDocument();

      renderCell('Students Enrolled', createCellProps('numberOfStudents'));
      expect(screen.getByText('20')).toBeInTheDocument();
    });

    test('renders formatted Start Date and End Date', () => {
      renderCell('Start date', createCellProps('startDate'));
      expect(screen.getByText(`formatted-${mockRowData.startDate}`)).toBeInTheDocument();

      renderCell('End date', createCellProps('endDate'));
      expect(screen.getByText(`formatted-${mockRowData.endDate}`)).toBeInTheDocument();
    });
  });
});

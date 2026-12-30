/* eslint-disable react/prop-types, func-names */
import { fireEvent, waitFor } from '@testing-library/react';

import { columns } from 'features/Classes/ClassesTable/columns';
import { renderWithProviders } from 'test-utils';
import { useClassInsightsAccess } from 'hooks';

import * as classesThunks from 'features/Classes/data/thunks';
import * as coursesThunks from 'features/Courses/data/thunks';

jest.mock('hooks', () => ({
  ...jest.requireActual('hooks'),
  useClassInsightsAccess: jest.fn(() => ({ hasAccess: false, isLoading: false })),
}));

jest.mock('features/Classes/data/thunks', () => ({
  ...jest.requireActual('features/Classes/data/thunks'),
  supersetUrlClassesDashboard: jest.fn(),
  downloadGradebookCsv: jest.fn(),
}));

jest.mock('features/Courses/data/thunks', () => ({
  ...jest.requireActual('features/Courses/data/thunks'),
  toggleClassVisibility: jest.fn(() => () => Promise.resolve({ success: true, message: 'Class hidden successfully' })),
}));

jest.mock('@edx/frontend-platform', () => ({
  getConfig: () => ({
    CLASSES_INSIGHTS_FLAG: true,
    GRADEBOOK_MICROFRONTEND_URL: '',
    LMS_BASE_URL: '',
    LEARNING_MICROFRONTEND_URL: '',
  }),
}));

jest.mock('@openedx/paragon', () => {
  /* eslint-disable no-shadow, global-require */
  const React = require('react');

  const Dropdown = ({ children }) => <div>{children}</div>;

  Dropdown.Toggle = function ({ children, ...props }) {
    return (
      <button type="button" {...props}>
        {children}
      </button>
    );
  };

  Dropdown.Menu = function ({ children }) {
    return <div>{children}</div>;
  };

  Dropdown.Item = function ({ children, ...props }) {
    return (
      <button type="button" {...props}>
        {children}
      </button>
    );
  };

  return {
    Dropdown,
    IconButton: ({
      iconAs, as, src, ...props
    }) => <button type="button" {...props} />,
    Icon: () => <span />,
    Toast: ({ show, children }) => (show ? <div data-testid="toast-message">{children}</div> : null),
    useToggle: (initial = false) => {
      const [value, setValue] = React.useState(initial);
      return [value, () => setValue(true), () => setValue(false)];
    },
  };
});

jest.mock('features/Courses/AddClass', () => function () {
  return <div data-testid="add-class" />;
});

jest.mock('features/Common/DeleteModal', () => function () {
  return <div data-testid="delete-modal" />;
});

jest.mock('features/Classes/EnrollStudent', () => function () {
  return <div data-testid="enroll-student" />;
});

describe('columns', () => {
  const classDataMock = {
    masterCourseName: 'course example',
    masterCourseId: 'demo course',
    classId: 'class 01',
    className: 'class example',
    startDate: '',
    endDate: '',
    minStudents: 10,
    maxStudents: 100,
  };

  beforeEach(() => {
    classesThunks.supersetUrlClassesDashboard.mockResolvedValue(null);
    classesThunks.downloadGradebookCsv.mockReturnValue(() => Promise.resolve());
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('returns an array of columns with correct properties', () => {
    expect(columns).toBeInstanceOf(Array);
    expect(columns).toHaveLength(10);

    const [
      dropdownColumn,
      classNameColumn,
      courseTitle,
      instructor,
      minStudentsAllowed,
      maxStudents,
      studentsEnrolled,
      startDate,
      endDate,
      status,
    ] = columns;

    expect(dropdownColumn).toHaveProperty('Header', '');
    expect(dropdownColumn).toHaveProperty('accessor', 'courseName');

    expect(classNameColumn).toHaveProperty('Header', 'Class');
    expect(classNameColumn).toHaveProperty('accessor', 'className');

    expect(instructor).toHaveProperty('Header', 'Instructor');
    expect(instructor).toHaveProperty('accessor', 'instructors');

    expect(minStudentsAllowed).toHaveProperty('Header', 'Min');
    expect(minStudentsAllowed).toHaveProperty('accessor', 'minStudentsAllowed');

    expect(courseTitle).toHaveProperty('Header', 'Course Title');
    expect(courseTitle).toHaveProperty('accessor', 'masterCourseName');

    expect(studentsEnrolled).toHaveProperty('Header', 'Students Enrolled');
    expect(studentsEnrolled).toHaveProperty('accessor', 'numberOfStudents');

    expect(maxStudents).toHaveProperty('Header', 'Max');
    expect(maxStudents).toHaveProperty('accessor', 'maxStudents');

    expect(startDate).toHaveProperty('Header', 'Start Date');
    expect(startDate).toHaveProperty('accessor', 'startDate');

    expect(endDate).toHaveProperty('Header', 'End Date');
    expect(endDate).toHaveProperty('accessor', 'endDate');

    expect(status).toHaveProperty('Header', 'Status');
    expect(status).toHaveProperty('accessor', 'hidden');
  });

  test('Status column renders Visible/Hidden based on the hidden flag', () => {
    const statusColumn = columns[9];

    const { getByText, rerender } = renderWithProviders(
      statusColumn.Cell({ row: { original: { ...classDataMock, hidden: true } } }),
    );
    expect(getByText('Hidden')).toBeInTheDocument();

    rerender(statusColumn.Cell({ row: { original: { ...classDataMock, hidden: false } } }));
    expect(getByText('Visible')).toBeInTheDocument();

    rerender(statusColumn.Cell({ row: { original: { ...classDataMock } } }));
    expect(getByText('Visible')).toBeInTheDocument();
  });

  test('Show menu dropdown', async () => {
    const ActionColumn = () => columns[0].Cell({
      row: {
        values: {
          masterCourseName: 'course example',
        },
        original: { ...classDataMock },
      },
    });

    const mockStore = {
      classes: {
        table: {
          data: [
            { ...classDataMock },
          ],
          count: 2,
          num_pages: 1,
          current_page: 1,
        },
        allClasses: {
          data: [
            { ...classDataMock },
          ],
        },
      },
    };

    const { getByText, getByTestId, getAllByRole } = renderWithProviders(<ActionColumn />, {
      preloadedState: mockStore,
      initialEntries: ['/classes/'],
    });

    const button = getByTestId('droprown-action');
    fireEvent.click(button);
    const editButton = getAllByRole('button')[2];
    expect(editButton).toBeInTheDocument();
    fireEvent.click(editButton);
    expect(getByText('View class content')).toBeInTheDocument();
    expect(getByText('Manage Instructors')).toBeInTheDocument();
    expect(getByText('Edit Class')).toBeInTheDocument();
    expect(getByText('Gradebook')).toBeInTheDocument();
    expect(getByText('Download gradebook')).toBeInTheDocument();
    expect(getByText('Enroll student')).toBeInTheDocument();
    expect(getByText('Delete Class')).toBeInTheDocument();
  });

  test('hides Enroll student when the class belongs to a session', () => {
    const ActionColumn = () => columns[0].Cell({
      row: {
        values: { masterCourseName: 'course example' },
        original: { ...classDataMock, offeringRunId: 42 },
      },
    });

    const { queryByText, getByText, getByTestId } = renderWithProviders(<ActionColumn />, {
      initialEntries: ['/classes/'],
    });

    fireEvent.click(getByTestId('droprown-action'));

    expect(queryByText('Enroll student')).not.toBeInTheDocument();
    expect(getByText('Edit Class')).toBeInTheDocument();
  });

  test('opens the CCX Coach Dashboard in a new tab when Schedule is clicked', async () => {
    const openSpy = jest.spyOn(window, 'open').mockImplementation(() => {});

    const ActionColumn = () => columns[0].Cell({
      row: {
        values: {
          masterCourseName: 'course example',
        },
        original: { ...classDataMock, classId: 'ccx-v1:VUE+cs2026+2026_t1+ccx@100' },
      },
    });

    const mockStore = {
      classes: {
        table: {
          data: [{ ...classDataMock }],
          count: 1,
          num_pages: 1,
          current_page: 1,
        },
        allClasses: {
          data: [{ ...classDataMock }],
        },
      },
    };

    const { getByText, getByTestId } = renderWithProviders(<ActionColumn />, {
      preloadedState: mockStore,
      initialEntries: ['/classes/'],
    });

    fireEvent.click(getByTestId('droprown-action'));
    fireEvent.click(getByText('Schedule'));

    expect(openSpy).toHaveBeenCalledWith(
      '/courses/ccx-v1:VUE+cs2026+2026_t1+ccx@100/ccx_coach',
      '_blank',
      'noopener,noreferrer',
    );

    openSpy.mockRestore();
  });

  test('shows Hide class action for a visible class and dispatches the toggle', async () => {
    const actionColumn = columns.find((column) => column.cellClassName === 'dropdownColumn');
    const ActionColumn = () => actionColumn.Cell({
      row: {
        values: { masterCourseName: 'course example' },
        original: { ...classDataMock, hidden: false },
      },
    });

    const mockStore = {
      classes: {
        table: {
          data: [{ ...classDataMock }],
          count: 1,
          num_pages: 1,
          current_page: 1,
        },
        allClasses: { data: [{ ...classDataMock }] },
      },
    };

    const { getByText, getByTestId } = renderWithProviders(<ActionColumn />, {
      preloadedState: mockStore,
      initialEntries: ['/classes/'],
    });

    fireEvent.click(getByTestId('droprown-action'));
    expect(getByText('Hide class')).toBeInTheDocument();

    fireEvent.click(getByTestId('toggle-visibility-action'));

    await waitFor(() => {
      expect(coursesThunks.toggleClassVisibility).toHaveBeenCalledWith(classDataMock.classId, true);
    });
  });

  test('shows Show class action for a hidden class and dispatches the toggle', async () => {
    const actionColumn = columns.find((column) => column.cellClassName === 'dropdownColumn');
    const ActionColumn = () => actionColumn.Cell({
      row: {
        values: { masterCourseName: 'course example' },
        original: { ...classDataMock, hidden: true },
      },
    });

    const mockStore = {
      classes: {
        table: {
          data: [{ ...classDataMock }],
          count: 1,
          num_pages: 1,
          current_page: 1,
        },
        allClasses: { data: [{ ...classDataMock }] },
      },
    };

    const { getByText, getByTestId } = renderWithProviders(<ActionColumn />, {
      preloadedState: mockStore,
      initialEntries: ['/classes/'],
    });

    fireEvent.click(getByTestId('droprown-action'));
    expect(getByText('Show class')).toBeInTheDocument();

    fireEvent.click(getByTestId('toggle-visibility-action'));

    await waitFor(() => {
      expect(coursesThunks.toggleClassVisibility).toHaveBeenCalledWith(classDataMock.classId, false);
    });
  });

  test('shows a toast message after toggling visibility', async () => {
    coursesThunks.toggleClassVisibility.mockReturnValueOnce(
      () => Promise.resolve({ success: true, message: 'Class hidden successfully' }),
    );

    const actionColumn = columns.find((column) => column.cellClassName === 'dropdownColumn');
    const ActionColumn = () => actionColumn.Cell({
      row: {
        values: { masterCourseName: 'course example' },
        original: { ...classDataMock, hidden: false },
      },
    });

    const mockStore = {
      classes: {
        table: {
          data: [{ ...classDataMock }],
          count: 1,
          num_pages: 1,
          current_page: 1,
        },
        allClasses: { data: [{ ...classDataMock }] },
      },
    };

    const { getByTestId, findByTestId } = renderWithProviders(<ActionColumn />, {
      preloadedState: mockStore,
      initialEntries: ['/classes/'],
    });

    fireEvent.click(getByTestId('droprown-action'));
    fireEvent.click(getByTestId('toggle-visibility-action'));

    const toast = await findByTestId('toast-message');
    expect(toast).toHaveTextContent('Class hidden successfully');
  });

  test('does not dispatch a second toggle while one is in flight', async () => {
    let resolveToggle;
    coursesThunks.toggleClassVisibility.mockClear();
    coursesThunks.toggleClassVisibility.mockReturnValueOnce(
      () => new Promise((resolve) => { resolveToggle = resolve; }),
    );

    const actionColumn = columns.find((column) => column.cellClassName === 'dropdownColumn');
    const ActionColumn = () => actionColumn.Cell({
      row: {
        values: { masterCourseName: 'course example' },
        original: { ...classDataMock, hidden: false },
      },
    });

    const mockStore = {
      classes: {
        table: {
          data: [{ ...classDataMock }],
          count: 1,
          num_pages: 1,
          current_page: 1,
        },
        allClasses: { data: [{ ...classDataMock }] },
      },
    };

    const { getByTestId } = renderWithProviders(<ActionColumn />, {
      preloadedState: mockStore,
      initialEntries: ['/classes/'],
    });

    fireEvent.click(getByTestId('droprown-action'));
    fireEvent.click(getByTestId('toggle-visibility-action'));
    fireEvent.click(getByTestId('toggle-visibility-action'));

    expect(coursesThunks.toggleClassVisibility).toHaveBeenCalledTimes(1);

    resolveToggle({ success: true, message: 'Class hidden successfully' });
    await waitFor(() => {
      expect(coursesThunks.toggleClassVisibility).toHaveBeenCalledTimes(1);
    });
  });

  test('Downloads the gradebook when the action is clicked', async () => {
    const ActionColumn = () => columns[0].Cell({
      row: {
        values: {
          masterCourseName: 'course example',
        },
        original: { ...classDataMock },
      },
    });

    const mockStore = {
      classes: {
        table: {
          data: [
            { ...classDataMock },
          ],
          count: 2,
          num_pages: 1,
          current_page: 1,
        },
        allClasses: {
          data: [
            { ...classDataMock },
          ],
        },
      },
    };

    const { getByTestId } = renderWithProviders(<ActionColumn />, {
      preloadedState: mockStore,
      initialEntries: ['/classes/'],
    });

    fireEvent.click(getByTestId('droprown-action'));
    fireEvent.click(getByTestId('download-gradebook-action'));

    await waitFor(() => {
      expect(classesThunks.downloadGradebookCsv).toHaveBeenCalledWith(
        classDataMock.classId,
        expect.any(Function),
      );
    });
  });

  test('Show Lab Dashboard option when link is sent', async () => {
    const ActionColumn = () => columns[0].Cell({
      row: {
        values: {
          masterCourseName: 'course example',
        },
        original: {
          ...classDataMock,
          labSummaryTag: 'skillable-dashboard',
        },
      },
    });

    const mockStore = {
      classes: {
        table: {
          data: [
            { ...classDataMock, labSummaryTag: 'skillable-dashboard' },
          ],
          count: 2,
          num_pages: 1,
          current_page: 1,
        },
        allClasses: {
          data: [
            { ...classDataMock },
          ],
        },
      },
    };

    const { getByText, getByTestId } = renderWithProviders(<ActionColumn />, {
      preloadedState: mockStore,
      initialEntries: ['/classes/'],
    });

    const button = getByTestId('droprown-action');
    fireEvent.click(button);
    expect(getByText('Lab Dashboard')).toBeInTheDocument();
  });

  test('shows “Classes Insights (Beta)” when a dashboard URL is available', async () => {
    classesThunks.supersetUrlClassesDashboard.mockResolvedValue(
      'https://superset.example.com/dashboard/42',
    );

    const ActionColumn = () => columns[0].Cell({
      row: {
        values: { masterCourseName: 'course example' },
        original: { ...classDataMock },
      },
    });

    const mockStore = {
      main: {
        selectedInstitution: { id: 1 },
      },
      courses: {
        newClass: {
          status: 'idle',
        },
      },
      classes: {
        table: {
          data: [{ ...classDataMock }],
          count: 1,
          num_pages: 1,
          current_page: 1,
        },
        allClasses: {
          data: [{ ...classDataMock }],
        },
      },
    };

    const { getByTestId, findByText } = renderWithProviders(<ActionColumn />, {
      preloadedState: mockStore,
      initialEntries: ['/classes/'],
    });

    await waitFor(() => {
      expect(classesThunks.supersetUrlClassesDashboard).toHaveBeenCalled();
    });

    fireEvent.click(getByTestId('droprown-action'));

    expect(await findByText('Classes Insights (Beta)')).toBeInTheDocument();
  });

  test('shows Class Insights link alongside legacy link when authorized', async () => {
    useClassInsightsAccess.mockReturnValue({ hasAccess: true, isLoading: false });
    classesThunks.supersetUrlClassesDashboard.mockResolvedValue(
      'https://superset.example.com/dashboard/42',
    );

    const ActionColumn = () => columns[0].Cell({
      row: {
        values: { masterCourseName: 'course example' },
        original: { ...classDataMock },
      },
    });

    const mockStore = {
      main: { selectedInstitution: { id: 7 } },
      courses: { newClass: { status: 'idle' } },
      classes: {
        table: {
          data: [{ ...classDataMock }], count: 1, num_pages: 1, current_page: 1,
        },
        allClasses: { data: [{ ...classDataMock }] },
      },
    };

    const { getByTestId, findByText, getByRole } = renderWithProviders(<ActionColumn />, {
      preloadedState: mockStore,
      initialEntries: ['/classes/'],
    });

    await waitFor(() => {
      expect(classesThunks.supersetUrlClassesDashboard).toHaveBeenCalled();
    });

    fireEvent.click(getByTestId('droprown-action'));

    const link = getByRole('link', { name: 'Class Insights' });
    expect(link).toHaveAttribute(
      'href',
      `/courses/${encodeURIComponent(classDataMock.masterCourseId)}/${encodeURIComponent(classDataMock.classId)}/insights?institutionId=7`,
    );
    expect(await findByText('Classes Insights (Beta)')).toBeInTheDocument();
  });
});

import { fireEvent } from '@testing-library/react';
import { Route } from 'react-router-dom';

import { renderWithProviders } from 'test-utils';
import { columns } from 'features/Students/StudentsTable/columns';

describe('StudentsTable Columns', () => {
  const mockStore = {
    main: {
      selectedInstitution: {
        id: 1,
      },
    },
    students: {
      table: {
        next: null,
        previous: null,
        count: 1,
        numPages: 1,
        currentPage: 1,
        start: 0,
        data: [
          {
            learnerName: 'Test User',
            learnerEmail: 'testuser@example.com',
            courseId: 'course-v1:demo+demo1+2020',
            courseName: 'Demo Course 1',
            classId: 'ccx-v1:demo+demo1+2020+ccx@3',
            className: 'test ccx1',
            created: '2024-02-13T18:31:27.399407Z',
            status: 'Active',
            examReady: {
              status: 'NOT_STARTED',
              last_exam_date: null,
              eppDaysLeft: 3,
            },
            startDate: '2024-02-13T17:42:22Z',
            endDate: null,
            completePercentage: 0.0,
          },
        ],
      },
    },
  };

  test('returns an array of columns with correct properties', () => {
    expect(columns).toBeInstanceOf(Array);
    expect(columns).toHaveLength(12);

    const [
      actionCol,
      studentCol,
      emailCol,
      lastLoginCol,
      lastAccessCol,
      statusCol,
      classNameCol,
      dateCol,
      progressColumn,
      examReadyCol,
      lastExamCol,
      eppDaysLeftCol,
    ] = columns;

    expect(actionCol).toHaveProperty('accessor', 'classId');

    expect(studentCol).toHaveProperty('Header', 'Student');
    expect(studentCol).toHaveProperty('accessor', 'learnerName');

    expect(emailCol).toHaveProperty('Header', 'Email');
    expect(emailCol).toHaveProperty('accessor', 'learnerEmail');

    expect(lastLoginCol).toHaveProperty('Header', 'Last Login');
    expect(lastLoginCol).toHaveProperty('accessor', 'lastLogin');

    expect(lastAccessCol).toHaveProperty('Header', 'Last Access');
    expect(lastAccessCol).toHaveProperty('accessor', 'lastAccess');

    expect(statusCol).toHaveProperty('Header', 'Status');
    expect(statusCol).toHaveProperty('accessor', 'status');

    expect(classNameCol).toHaveProperty('Header', 'Class Name');
    expect(classNameCol).toHaveProperty('accessor', 'className');

    expect(dateCol).toHaveProperty('Header', 'Start - End Date');
    expect(dateCol).toHaveProperty('accessor', 'startDate');

    expect(progressColumn).toHaveProperty('Header', 'Current Grade');
    expect(progressColumn).toHaveProperty('accessor', 'completePercentage');

    expect(examReadyCol).toHaveProperty('Header', 'Exam Ready');
    expect(examReadyCol).toHaveProperty('accessor', 'examReady');

    expect(lastExamCol).toHaveProperty('Header', 'Last exam date');
    expect(lastExamCol).toHaveProperty('accessor', 'examReady.lastExamDate');

    expect(eppDaysLeftCol).toHaveProperty('accessor', 'examReady.eppDaysLeft');
    expect(typeof eppDaysLeftCol.Header).toBe('function');
  });

  test('renders Last Login date formatted', () => {
    const LastLoginCell = () => columns[3].Cell({
      row: { original: { lastLogin: '2024-03-15T10:00:00Z', status: 'Active' } },
    });

    const { getByText } = renderWithProviders(<LastLoginCell />, { preloadedState: mockStore });

    expect(getByText('03/15/24')).toBeInTheDocument();
  });

  test('renders Last Login date as -- when enrollment is pending', () => {
    const LastLoginCell = () => columns[3].Cell({
      row: { original: { lastLogin: '2024-03-15T10:00:00Z', status: 'pending' } },
    });

    const { getByText } = renderWithProviders(<LastLoginCell />, { preloadedState: mockStore });

    expect(getByText('--')).toBeInTheDocument();
  });

  test('renders Last Login date as -- when null', () => {
    const LastLoginCell = () => columns[3].Cell({
      row: { original: { lastLogin: null, status: 'Active' } },
    });

    const { getByText } = renderWithProviders(<LastLoginCell />, { preloadedState: mockStore });

    expect(getByText('--')).toBeInTheDocument();
  });

  test('renders Last Access date formatted', () => {
    const LastAccessCell = () => columns[4].Cell({
      row: { original: { lastAccess: '2024-03-15T10:00:00Z', status: 'Active' } },
    });

    const { getByText } = renderWithProviders(<LastAccessCell />, { preloadedState: mockStore });

    expect(getByText('03/15/24')).toBeInTheDocument();
  });

  test('renders Last Access date as -- when enrollment is pending', () => {
    const LastAccessCell = () => columns[4].Cell({
      row: { original: { lastAccess: '2024-03-15T10:00:00Z', status: 'pending' } },
    });

    const { getByText } = renderWithProviders(<LastAccessCell />, { preloadedState: mockStore });

    expect(getByText('--')).toBeInTheDocument();
  });

  test('renders Last Access date as -- when null', () => {
    const LastAccessCell = () => columns[4].Cell({
      row: { original: { lastAccess: null, status: 'Active' } },
    });

    const { getByText } = renderWithProviders(<LastAccessCell />, { preloadedState: mockStore });

    expect(getByText('--')).toBeInTheDocument();
  });

  test('renders dropdown menu correctly', async () => {
    const ActionColumn = () => columns[0].Cell({
      row: {
        values: {
          classId: 'CCX1',
          status: 'Active',
        },
        original: {
          classId: 'CCX1',
          userId: '1',
          learnerEmail: 'test@example.com',
        },
      },
    });

    const component = renderWithProviders(
      <Route path="/students" element={<ActionColumn />} />,
      {
        preloadedState: mockStore,
        initialEntries: ['/students'],
      },
    );

    const button = component.getByTestId('droprown-action');
    fireEvent.click(button);

    expect(component.getByText('View progress')).toBeInTheDocument();
  });

  test.each([
    ['shows', 'a regular class', { offeringRunId: null, status: 'Active' }, true],
    ['hides', 'a session class', { offeringRunId: 42, status: 'Active' }, false],
    ['hides', 'an expired enrollment of a regular class', { offeringRunId: null, status: 'Expired' }, false],
  ])('%s Delete Enrollment for %s', (_action, _case, { offeringRunId, status }, isVisible) => {
    const ActionColumn = () => columns[0].Cell({
      row: {
        values: { classId: 'CCX1', status },
        original: {
          classId: 'CCX1',
          userId: '1',
          learnerEmail: 'test@example.com',
          offeringRunId,
          status,
        },
      },
    });

    const component = renderWithProviders(<ActionColumn />, { preloadedState: mockStore });

    fireEvent.click(component.getByTestId('droprown-action'));

    expect(component.getByText('View progress')).toBeInTheDocument();
    expect(component.queryAllByText('Delete Enrollment')).toHaveLength(isVisible ? 1 : 0);
  });

  test('renders EPP Days Left cell with correct value', () => {
    const EppDaysColumn = columns[11];
    const CellComponent = () => EppDaysColumn.Cell({
      row: {
        values: {
          examReady: { eppDaysLeft: 3 },
        },
      },
    });

    const { getByText } = renderWithProviders(
      <Route path="/" element={<CellComponent />} />,
      { preloadedState: mockStore },
    );

    expect(getByText('3')).toBeInTheDocument();
  });

  test('renders EPP Days Left cell as "--" when null', () => {
    const EppDaysColumn = columns[11];
    const CellComponent = () => EppDaysColumn.Cell({
      row: {
        values: {
          examReady: { eppDaysLeft: null },
        },
      },
    });

    const { getByText } = renderWithProviders(
      <Route path="/" element={<CellComponent />} />,
      { preloadedState: mockStore },
    );

    expect(getByText('--')).toBeInTheDocument();
  });
});

import { Route } from 'react-router-dom';
import { fireEvent } from '@testing-library/react';

import { renderWithProviders } from 'test-utils';
import VoucherOptions from 'features/Main/VoucherOptions';
import { getColumns } from '../columns';

jest.mock('@edx/frontend-platform', () => ({
  getConfig: jest.fn(() => ({
    PSS_ENABLE_ASSIGN_VOUCHER: true,
    LEARNING_MICROFRONTEND_URL: 'http://localhost:2000',
  })),
}));

jest.mock('features/Main/VoucherOptions', () => jest.fn(() => null));

describe('getColumns', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const mockStore = {
    main: {
      selectedInstitution: { id: 1 },
    },
    students: {
      table: {
        results: [
          {
            user_id: 1,
            learnerName: 'Test User',
            learnerEmail: 'testuser@example.com',
            courseId: 'course-v1:demo+demo1+2020',
            courseName: 'Demo Course 1',
            classId: 'ccx-v1:demo+demo1+2020+ccx@3',
            className: 'test ccx1',
            status: 'Active',
            examReady: {
              status: 'NOT_STARTED',
              lastExamDate: null,
              eppDaysLeft: 3,
            },
            completePercentage: 0.5,
          },
        ],
      },
      vouchers: {
        results: [
          {
            id: 1,
            created: '2025-11-11T13:28:27.376964Z',
            modified: '2025-11-11T17:42:13.680764Z',
            discount_code: '',
            institution_uuid: 'e6370720-6e6b-4c22-9d5d-49e0da0d3dbe',
            master_course_id: 'course-v1:VUE+9780138261375+2025',
            exam_series_code: 'CODE-TEST',
            status: 'Available',
            computedStatus: 'assigned',
            user: 1,
          },
        ],
      },
    },
  };

  test('Should return an array of columns with correct properties', () => {
    const columns = getColumns({ enableVoucherColumn: true });

    expect(columns).toBeInstanceOf(Array);
    expect(columns).toHaveLength(11);

    const [
      actions,
      student,
      learnerEmail,
      lastAccessDate,
      lastLoginPlatform,
      status,
      voucherStatus,
      completePercentage,
      examReady,
      lastExam,
      eppDaysLeft,
    ] = columns;

    expect(actions).toHaveProperty('accessor', 'classId');
    expect(student).toHaveProperty('Header', 'Student');
    expect(learnerEmail).toHaveProperty('Header', 'Email');
    expect(lastAccessDate).toHaveProperty('Header', 'Last Login');
    expect(lastAccessDate).toHaveProperty('accessor', 'lastLogin');
    expect(lastLoginPlatform).toHaveProperty('Header', 'Last Access');
    expect(lastLoginPlatform).toHaveProperty('accessor', 'lastAccess');
    expect(status).toHaveProperty('Header', 'Status');
    expect(voucherStatus).toHaveProperty('Header', 'Voucher Status');
    expect(completePercentage).toHaveProperty('Header', 'Current Grade');
    expect(examReady).toHaveProperty('Header', 'Exam Ready');
    expect(lastExam).toHaveProperty('Header', 'Last exam date');
    expect(eppDaysLeft).toHaveProperty('accessor', 'examReady.eppDaysLeft');
  });

  test('renders Student cell with link', () => {
    const columns = getColumns();

    const StudentColumn = () => columns[1].Cell({
      row: {
        values: { learnerName: 'Test User' },
        original: { learnerEmail: 'testuser@example.com' },
      },
    });

    const { getByText } = renderWithProviders(
      <Route
        path="/courses/:courseName/:className"
        element={<StudentColumn />}
      />,
      {
        preloadedState: mockStore,
        initialEntries: ['/courses/Demo/test'],
      },
    );

    const link = getByText('Test User');
    expect(link).toBeInTheDocument();
    expect(link.tagName).toBe('A');
  });

  test('renders Status badge', () => {
    const columns = getColumns();

    const StatusColumn = () => columns[5].Cell({
      row: { values: { status: 'Active' } },
    });

    const { getByText } = renderWithProviders(
      <StatusColumn />,
      { preloadedState: mockStore },
    );

    expect(getByText('Active')).toBeInTheDocument();
  });

  test('renders Last Login date formatted', () => {
    const cols = getColumns();

    const LastLoginCell = () => cols[3].Cell({
      row: { original: { lastLogin: '2024-03-15T10:00:00Z', status: 'Active' } },
    });

    const { getByText } = renderWithProviders(<LastLoginCell />, { preloadedState: mockStore });

    expect(getByText('03/15/24')).toBeInTheDocument();
  });

  test('renders Last Login date as -- when enrollment is pending', () => {
    const cols = getColumns();

    const LastLoginCell = () => cols[3].Cell({
      row: { original: { lastLogin: '2024-03-15T10:00:00Z', status: 'pending' } },
    });

    const { getByText } = renderWithProviders(<LastLoginCell />, { preloadedState: mockStore });

    expect(getByText('--')).toBeInTheDocument();
  });

  test('renders Last Login date as -- when null', () => {
    const cols = getColumns();

    const LastLoginCell = () => cols[3].Cell({
      row: { original: { lastLogin: null, status: 'Active' } },
    });

    const { getByText } = renderWithProviders(<LastLoginCell />, { preloadedState: mockStore });

    expect(getByText('--')).toBeInTheDocument();
  });

  test('renders Last Access date formatted', () => {
    const cols = getColumns();

    const LastAccessCell = () => cols[4].Cell({
      row: { original: { lastAccess: '2024-03-15T10:00:00Z', status: 'Active' } },
    });

    const { getByText } = renderWithProviders(<LastAccessCell />, { preloadedState: mockStore });

    expect(getByText('03/15/24')).toBeInTheDocument();
  });

  test('renders Last Access date as -- when null', () => {
    const cols = getColumns();

    const LastAccessCell = () => cols[4].Cell({
      row: { original: { lastAccess: null, status: 'Active' } },
    });

    const { getByText } = renderWithProviders(<LastAccessCell />, { preloadedState: mockStore });

    expect(getByText('--')).toBeInTheDocument();
  });

  test('renders Current Grade with safe value', () => {
    const columns = getColumns();

    const GradeColumn = () => columns[6].Cell({
      row: { values: { completePercentage: 25.8 } },
    });

    const { getByText } = renderWithProviders(
      <GradeColumn />,
      { preloadedState: mockStore },
    );

    expect(getByText('25%')).toBeInTheDocument();
  });

  test('renders Exam Ready ProgressSteps', () => {
    const columns = getColumns();

    const ExamColumn = () => columns[7].Cell({
      row: {
        values: {
          examReady: { status: 'NOT_STARTED' },
        },
      },
    });

    const { container } = renderWithProviders(
      <ExamColumn />,
      { preloadedState: mockStore },
    );

    expect(container.querySelector('.progress-steps')).toBeInTheDocument();
  });

  test('renders Last exam date as -- when null', () => {
    const columns = getColumns();

    const LastExamColumn = () => columns[8].Cell({
      row: {
        values: {
          examReady: { lastExamDate: null },
        },
      },
    });

    const { getByText } = renderWithProviders(
      <LastExamColumn />,
      { preloadedState: mockStore },
    );

    expect(getByText('--')).toBeInTheDocument();
  });

  test('renders Epp Days Left when value exists', () => {
    const columns = getColumns();

    const EppDaysColumn = () => columns[9].Cell({
      row: { values: { examReady: { eppDaysLeft: 3 } } },
    });

    const { getByText } = renderWithProviders(
      <EppDaysColumn />,
      { preloadedState: mockStore },
    );

    expect(getByText('3')).toBeInTheDocument();
  });

  test('renders Epp Days Left as -- when null', () => {
    const columns = getColumns();

    const EppDaysColumn = () => columns[9].Cell({
      row: { values: { examReady: { eppDaysLeft: null } } },
    });

    const { getByText } = renderWithProviders(
      <EppDaysColumn />,
      { preloadedState: mockStore },
    );

    expect(getByText('--')).toBeInTheDocument();
  });

  test('renders Actions dropdown', () => {
    const columns = getColumns();

    const ActionColumn = () => columns[0].Cell({
      row: {
        values: { classId: 'CCX1' },
        original: {
          classId: 'CCX1',
          learnerEmail: 'test@example.com',
          userId: '1',
          status: 'Active',
          courseId: 'course-v1:demo+demo1+2020',
        },
      },
    });

    const component = renderWithProviders(
      <ActionColumn />,
      { preloadedState: mockStore },
    );

    const btn = component.getByTestId('droprown-action');
    fireEvent.click(btn);

    expect(component.getByText('View progress')).toBeInTheDocument();
  });

  test('renders Voucher option only when displayVoucherOptions = true', () => {
    const onVoucherActionSuccess = jest.fn();
    const columns = getColumns({
      displayVoucherOptions: true,
      onVoucherActionSuccess,
    });

    const ActionColumn = () => columns[0].Cell({
      row: {
        values: { classId: 'CCX1' },
        original: {
          classId: 'CCX1',
          userId: '1',
          learnerEmail: 'testuser@example.com',
          courseId: 'course-v1:demo+demo1+2020',
          status: 'Active',
          voucherInfo: {
            computedStatus: 'assigned',
            showAssign: true,
          },
        },
      },
    });

    const component = renderWithProviders(
      <ActionColumn />,
      { preloadedState: mockStore },
    );

    fireEvent.click(component.getByTestId('droprown-action'));

    expect(VoucherOptions).toHaveBeenCalled();

    const voucherOptionsProps = VoucherOptions.mock.calls[VoucherOptions.mock.calls.length - 1][0];

    expect(voucherOptionsProps).toEqual(expect.objectContaining({
      courseId: 'course-v1:demo+demo1+2020',
      learnerEmail: 'testuser@example.com',
      showAssign: true,
      showRevoke: undefined,
      onVoucherActionSuccess,
    }));
  });

  test('does NOT render Voucher option when displayVoucherOptions = false', () => {
    const columns = getColumns();

    const ActionColumn = () => columns[0].Cell({
      row: {
        values: { classId: 'CCX1' },
        original: {
          classId: 'CCX1',
          userId: '1',
          learnerEmail: 'testuser@example.com',
          courseId: 'course-v1:demo+demo1+2020',
          status: 'Active',
        },
      },
    });

    const component = renderWithProviders(
      <ActionColumn />,
      { preloadedState: mockStore },
    );

    fireEvent.click(component.getByTestId('droprown-action'));

    expect(VoucherOptions).not.toHaveBeenCalled();
  });
});

describe('Voucher Status column', () => {
  const getVoucherCell = () => {
    const columns = getColumns({ enableVoucherColumn: true });
    const col = columns.find(c => c.accessor === 'voucherInfo');
    return col?.Cell;
  };

  const getText = rendered => (Array.isArray(rendered.props.children)
    ? rendered.props.children[0]
    : rendered.props.children);

  test('displays "assigned" with "success" variant when computedStatus is "assigned"', () => {
    const row = {
      values: {
        voucherInfo: { computedStatus: 'assigned' },
      },
    };

    const Cell = getVoucherCell();
    const rendered = Cell({ row });

    expect(rendered.props.variant).toBe('success');
    expect(getText(rendered)).toBe('assigned');
  });

  test('displays "revoked" with "danger" variant when computedStatus is "revoked"', () => {
    const row = {
      values: {
        voucherInfo: { computedStatus: 'revoked' },
      },
    };

    const Cell = getVoucherCell();
    const rendered = Cell({ row });

    expect(rendered.props.variant).toBe('danger');
    expect(getText(rendered)).toBe('revoked');
  });

  test('displays "not assigned" and "light" variant when voucherInfo is null', () => {
    const row = {
      values: {
        voucherInfo: null,
      },
    };

    const Cell = getVoucherCell();
    const rendered = Cell({ row });

    expect(rendered.props.variant).toBe('light');
    expect(getText(rendered)).toBe('not assigned');
  });

  test('displays "not assigned" and "light" variant when voucherInfo has no computedStatus', () => {
    const row = {
      values: {
        voucherInfo: {},
      },
    };

    const Cell = getVoucherCell();
    const rendered = Cell({ row });

    expect(rendered.props.variant).toBe('light');
    expect(getText(rendered)).toBe('not assigned');
  });

  test('falls back to "light" variant when computedStatus does not match existing ones', () => {
    const row = {
      values: {
        voucherInfo: { computedStatus: 'unknown' },
      },
    };

    const Cell = getVoucherCell();
    const rendered = Cell({ row });

    expect(rendered.props.variant).toBe('light');
    expect(getText(rendered)).toBe('unknown');
  });
});

describe('getColumns session variant', () => {
  test('omits Voucher Status, Exam Ready, Last exam date and Epp days left columns', () => {
    const columns = getColumns({ enableVoucherColumn: true, variant: 'session' });
    const headers = columns.map((col) => col.Header);
    const accessors = columns.map((col) => col.accessor);

    expect(columns).toHaveLength(7);
    expect(headers).not.toContain('Voucher Status');
    expect(headers).not.toContain('Exam Ready');
    expect(headers).not.toContain('Last exam date');
    expect(accessors).not.toContain('examReady.eppDaysLeft');
  });

  test('a class of a session opened from the regular flow omits the same columns', () => {
    const columns = getColumns({ enableVoucherColumn: true, isSessionClass: true });
    const accessors = columns.map((col) => col.accessor);

    expect(columns).toHaveLength(7);
    expect(accessors).not.toContain('voucherInfo');
    expect(accessors).not.toContain('examReady');
    expect(accessors).not.toContain('examReady.lastExamDate');
    expect(accessors).not.toContain('examReady.eppDaysLeft');
  });

  test('a class that is not part of a session keeps every column', () => {
    const accessors = getColumns({ enableVoucherColumn: true }).map((col) => col.accessor);

    expect(accessors).toEqual(expect.arrayContaining([
      'voucherInfo', 'examReady', 'examReady.lastExamDate', 'examReady.eppDaysLeft',
    ]));
  });

  test('does NOT render Delete Enrollment action for a student row', () => {
    const columns = getColumns({ variant: 'session' });

    const ActionColumn = () => columns[0].Cell({
      row: {
        values: { classId: 'CCX1' },
        original: {
          classId: 'CCX1',
          userId: '1',
          learnerEmail: 'testuser@example.com',
          courseId: 'course-v1:demo+demo1+2020',
          status: 'Active',
        },
      },
    });

    const component = renderWithProviders(
      <ActionColumn />,
      {
        preloadedState: {
          main: { selectedInstitution: { id: 1 } },
          students: { table: { data: [] } },
        },
      },
    );

    fireEvent.click(component.getByTestId('droprown-action'));

    expect(component.queryByText('Delete Enrollment')).not.toBeInTheDocument();
  });

  test('does NOT render Delete Enrollment for a class of a session in the regular flow', () => {
    const columns = getColumns({ isSessionClass: true });

    const ActionColumn = () => columns[0].Cell({
      row: {
        values: { classId: 'CCX1' },
        original: {
          classId: 'CCX1',
          userId: '1',
          learnerEmail: 'testuser@example.com',
          courseId: 'course-v1:demo+demo1+2020',
          status: 'Active',
        },
      },
    });

    const component = renderWithProviders(
      <ActionColumn />,
      {
        preloadedState: {
          main: { selectedInstitution: { id: 1 } },
          students: { table: { data: [] } },
        },
      },
    );

    fireEvent.click(component.getByTestId('droprown-action'));

    expect(component.queryByText('Delete Enrollment')).not.toBeInTheDocument();
  });
});

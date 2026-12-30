/* eslint-disable react/prop-types, no-shadow, global-require */
import { fireEvent, waitFor } from '@testing-library/react';
import { Route } from 'react-router-dom';

import { renderWithProviders } from 'test-utils';
import Actions from 'features/Classes/Class/ClassPage/Actions';
import { useGetClassesByCourseQuery } from 'features/Classes/data/classesApi';
import * as coursesThunks from 'features/Courses/data/thunks';
import { useClassInsightsAccess } from 'hooks';

const mockNavigate = jest.fn();

jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => mockNavigate,
}));

jest.mock('hooks', () => ({
  ...jest.requireActual('hooks'),
  useClassInsightsAccess: jest.fn(() => ({ hasAccess: false, isLoading: false })),
}));

jest.mock('@edx/frontend-platform', () => ({
  ...jest.requireActual('@edx/frontend-platform'),
  getConfig: () => ({
    LEARNING_MICROFRONTEND_URL: '',
    GRADEBOOK_MICROFRONTEND_URL: '',
    LMS_BASE_URL: '',
  }),
}));

jest.mock('@edx/frontend-platform/logging', () => ({
  logError: jest.fn(),
}));

jest.mock('features/Classes/data/classesApi', () => ({
  ...jest.requireActual('features/Classes/data/classesApi'),
  useGetClassesByCourseQuery: jest.fn(),
}));

jest.mock('features/Courses/data/thunks', () => ({
  ...jest.requireActual('features/Courses/data/thunks'),
  toggleClassVisibility: jest.fn(() => () => Promise.resolve({ success: true, message: 'Class hidden successfully' })),
}));

jest.mock('react-paragon-topaz', () => ({
  Button: ({ children, ...props }) => <button type="button" {...props}>{children}</button>,
  USER_ROLES: {
    GLOBAL_STAFF: 'GLOBAL_STAFF',
    INSTITUTION_ADMIN: 'INSTITUTION_ADMIN',
  },
  getUserRoles: jest.fn(() => ['INSTITUTION_ADMIN']),
}));

jest.mock('features/Courses/AddClass', () => function MockAddClass() {
  return <div data-testid="add-class" />;
});

jest.mock('features/Common/DeleteModal', () => function MockDeleteModal() {
  return <div data-testid="delete-modal" />;
});

jest.mock('features/Classes/EnrollStudent', () => function MockEnrollStudent() {
  return <div data-testid="enroll-student" />;
});

jest.mock('@openedx/paragon', () => {
  const React = require('react');

  const Dropdown = ({ children }) => <div>{children}</div>;
  Dropdown.Toggle = function DropdownToggle({ children, ...props }) {
    return <button type="button" {...props}>{children}</button>;
  };
  Dropdown.Menu = function DropdownMenu({ children }) {
    return <div>{children}</div>;
  };
  Dropdown.Item = function DropdownItem({ children, ...props }) {
    return <button type="button" {...props}>{children}</button>;
  };

  return {
    Dropdown,
    IconButton: (props) => <button type="button" {...props} />,
    Icon: () => <span />,
    Toast: ({ show, children }) => (show ? <div>{children}</div> : null),
    useToggle: (initial = false) => {
      const [value, setValue] = React.useState(initial);
      return [value, () => setValue(true), () => setValue(false)];
    },
  };
});

const courseId = 'course-v1:demo+demo1+2020';
const classId = 'ccx-v1:demo+demo1+2020+ccx@1';
const routePath = '/courses/:courseId/:classId';
const routeUrl = `/courses/${encodeURIComponent(courseId)}/${encodeURIComponent(classId)}`;

const preloadedState = {
  main: { selectedInstitution: { id: 1 } },
  courses: { newClass: { status: 'idle' } },
};

const renderActions = () => renderWithProviders(
  <Route path={routePath} element={<Actions previousPage="classes" />} />,
  { preloadedState, initialEntries: [routeUrl] },
);

describe('Class Details Actions - Hide/Show', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  test('shows Hide class for a visible class and dispatches the toggle', async () => {
    useGetClassesByCourseQuery.mockReturnValue({
      data: [{ classId, className: 'Test class', hidden: false }],
    });

    const { getByText, getByTestId } = renderActions();

    expect(getByText('Hide class')).toBeInTheDocument();

    fireEvent.click(getByTestId('toggle-visibility-action'));

    await waitFor(() => {
      expect(coursesThunks.toggleClassVisibility).toHaveBeenCalledWith(classId, true);
    });
  });

  test('shows Show class for a hidden class and dispatches the toggle', async () => {
    useGetClassesByCourseQuery.mockReturnValue({
      data: [{ classId, className: 'Test class', hidden: true }],
    });

    const { getByText, getByTestId } = renderActions();

    expect(getByText('Show class')).toBeInTheDocument();

    fireEvent.click(getByTestId('toggle-visibility-action'));

    await waitFor(() => {
      expect(coursesThunks.toggleClassVisibility).toHaveBeenCalledWith(classId, false);
    });
  });

  test('opens the CCX Coach Dashboard in a new tab when Schedule is clicked', () => {
    const openSpy = jest.spyOn(window, 'open').mockImplementation(() => {});

    useGetClassesByCourseQuery.mockReturnValue({
      data: [{ classId, className: 'Test class', hidden: false }],
    });

    const { getByText } = renderActions();

    fireEvent.click(getByText('Schedule'));

    expect(openSpy).toHaveBeenCalledWith(
      `/courses/${classId}/ccx_coach`,
      '_blank',
      'noopener,noreferrer',
    );

    openSpy.mockRestore();
  });
});

describe('Class Details Actions - session variant', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  const renderSessionActions = () => renderWithProviders(
    <Route path={routePath} element={<Actions previousPage="sessions" variant="session" />} />,
    { preloadedState, initialEntries: [routeUrl] },
  );

  test('hides Invite students, Hide/Show class and Delete class actions', () => {
    useGetClassesByCourseQuery.mockReturnValue({
      data: [{ classId, className: 'Test class', hidden: false }],
    });

    const { queryByText } = renderSessionActions();

    expect(queryByText('Invite students to enroll')).not.toBeInTheDocument();
    expect(queryByText('Hide class')).not.toBeInTheDocument();
    expect(queryByText('Show class')).not.toBeInTheDocument();
    expect(queryByText('Delete class')).not.toBeInTheDocument();
  });

  test('keeps the remaining actions available', () => {
    useGetClassesByCourseQuery.mockReturnValue({
      data: [{ classId, className: 'Test class', hidden: false }],
    });

    const { getByText } = renderSessionActions();

    expect(getByText('Edit class')).toBeInTheDocument();
    expect(getByText('Gradebook')).toBeInTheDocument();
    expect(getByText('Schedule')).toBeInTheDocument();
  });
});

describe('Class Details Actions - session classes', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  test('shows Invite students to enroll for a class that is not part of a session', () => {
    useGetClassesByCourseQuery.mockReturnValue({
      data: [{ classId, className: 'Test class', hidden: false }],
    });

    const { getByText, getByTestId } = renderActions();

    expect(getByText('Invite students to enroll')).toBeInTheDocument();
    expect(getByTestId('enroll-student')).toBeInTheDocument();
  });

  test('hides Invite students to enroll when the class has an offering run id', () => {
    useGetClassesByCourseQuery.mockReturnValue({
      data: [{
        classId, className: 'Test class', hidden: false, offeringRunId: 42,
      }],
    });

    const { queryByText, queryByTestId, getByText } = renderActions();

    expect(queryByText('Invite students to enroll')).not.toBeInTheDocument();
    expect(queryByTestId('enroll-student')).not.toBeInTheDocument();
    expect(getByText('Hide class')).toBeInTheDocument();
  });
});

describe('Class Details Actions - Class Insights entry point', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  test('hides Class Insights button when access is denied', () => {
    useClassInsightsAccess.mockReturnValue({ hasAccess: false, isLoading: false });
    useGetClassesByCourseQuery.mockReturnValue({
      data: [{ classId, className: 'Test class', hidden: false }],
    });

    const { queryByText } = renderActions();
    expect(queryByText('Class Insights')).not.toBeInTheDocument();
  });

  test('shows Class Insights button for session classes too and preserves institutionId', () => {
    useClassInsightsAccess.mockReturnValue({ hasAccess: true, isLoading: false });
    useGetClassesByCourseQuery.mockReturnValue({
      data: [{
        classId, className: 'Test class', hidden: false, offeringRunId: 42,
      }],
    });

    const { getByText } = renderActions();
    fireEvent.click(getByText('Class Insights'));

    expect(mockNavigate).toHaveBeenCalledWith(
      `/courses/${encodeURIComponent(courseId)}/${encodeURIComponent(classId)}/insights?institutionId=1`,
    );
  });
});

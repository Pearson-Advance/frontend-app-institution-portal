/* eslint-disable react/prop-types */
import React from 'react';
import {
  act,
  fireEvent,
  waitFor,
} from '@testing-library/react';
import { Route, Routes, useNavigate } from 'react-router-dom';
import { embedDashboard } from '@superset-ui/embedded-sdk';
import { getConfig } from '@edx/frontend-platform';
import { logError } from '@edx/frontend-platform/logging';

import { renderWithProviders } from 'test-utils';
import ClassInsightsPage from 'features/Classes/Class/ClassInsightsPage';
import { getClassDashboardToken } from 'features/Classes/data/api';
import { useGetClassesByCourseQuery } from 'features/Classes/data/classesApi';

jest.mock('@superset-ui/embedded-sdk', () => ({
  embedDashboard: jest.fn(),
}));

jest.mock('@edx/frontend-platform', () => ({
  ...jest.requireActual('@edx/frontend-platform'),
  getConfig: jest.fn(),
}));

jest.mock('@edx/frontend-platform/logging', () => ({
  logError: jest.fn(),
}));

jest.mock('features/Classes/data/api', () => ({
  ...jest.requireActual('features/Classes/data/api'),
  getClassDashboardToken: jest.fn(),
}));

jest.mock('features/Classes/data/classesApi', () => ({
  ...jest.requireActual('features/Classes/data/classesApi'),
  useGetClassesByCourseQuery: jest.fn(),
}));

jest.mock('react-paragon-topaz', () => ({
  Button: ({ children, ...props }) => <button type="button" {...props}>{children}</button>,
}));

const courseId = 'course-v1:PX+CS101+2026';
const classId1 = 'ccx-v1:PX+CS101+2026+ccx@1';
const classId2 = 'ccx-v1:PX+CS101+2026+ccx@2';
const routePath = '/courses/:courseId/:classId/insights';
const dashboardUuid = '11111111-2222-3333-4444-555555555555';
const supersetDomain = 'https://superset.example.com';

const renderPage = ({
  targetClassId = classId1,
  selectedInstitution = { id: 10 },
} = {}) => renderWithProviders(
  <Route path={routePath} element={<ClassInsightsPage />} />,
  {
    preloadedState: { main: { selectedInstitution } },
    initialEntries: [`/courses/${encodeURIComponent(courseId)}/${encodeURIComponent(targetClassId)}/insights?institutionId=${selectedInstitution.id}`],
  },
);

describe('ClassInsightsPage', () => {
  const mockUnmount = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    embedDashboard.mockReset();
    getClassDashboardToken.mockReset();

    getConfig.mockReturnValue({
      PSS_SUPERSET_DOMAIN: supersetDomain,
      PSS_CLASS_INSIGHTS_EMBEDDED_DASHBOARD_UUID: dashboardUuid,
    });

    useGetClassesByCourseQuery.mockReturnValue({
      data: [
        { id: 101, classId: classId1, className: 'Class One' },
        { id: 202, classId: classId2, className: 'Class Two' },
      ],
      isFetching: false,
      isError: false,
    });

    embedDashboard.mockResolvedValue({ unmount: mockUnmount });
    getClassDashboardToken.mockResolvedValue({ data: { guestToken: 'test-guest-jwt' } });
  });

  test('embeds the dashboard with expected config and fetches guest token with numeric class pk', async () => {
    const { getByText, getByTestId, queryByRole } = renderPage();

    expect(getByText('Class Insights: Class One')).toBeInTheDocument();
    expect(queryByRole('link', { name: 'Back to class' })).not.toBeInTheDocument();

    await waitFor(() => {
      expect(embedDashboard).toHaveBeenCalledTimes(1);
    });

    const callArgs = embedDashboard.mock.calls[0][0];
    expect(callArgs.id).toBe(dashboardUuid);
    expect(callArgs.supersetDomain).toBe(supersetDomain);
    expect(callArgs.mountPoint).toBe(getByTestId('class-insights-embed-container'));
    expect(callArgs.dashboardUiConfig).toEqual({
      hideTitle: true,
      hideChartControls: false,
      filters: {
        visible: true,
        expanded: false,
      },
    });

    const token = await callArgs.fetchGuestToken();
    expect(getClassDashboardToken).toHaveBeenCalledWith(101, 'class_insights');
    expect(token).toBe('test-guest-jwt');
  });

  test('cleans up and unmounts the iframe on unmount, class change, and institution change', async () => {
    const unmountFirst = jest.fn();
    const unmountSecond = jest.fn();
    embedDashboard
      .mockResolvedValueOnce({ unmount: unmountFirst })
      .mockResolvedValueOnce({ unmount: unmountSecond });

    const { rerender, unmount, getByTestId } = renderPage({ targetClassId: classId1 });

    await waitFor(() => {
      expect(embedDashboard).toHaveBeenCalledTimes(1);
    });

    const container = getByTestId('class-insights-embed-container');
    container.innerHTML = '<iframe title="embedded"></iframe>';

    // Simulate switching class
    useGetClassesByCourseQuery.mockReturnValue({
      data: [
        { id: 202, classId: classId1, className: 'Class Two' },
      ],
      isFetching: false,
      isError: false,
    });
    rerender(<Route path={routePath} element={<ClassInsightsPage />} />);

    await waitFor(() => {
      expect(unmountFirst).toHaveBeenCalledTimes(1);
      expect(embedDashboard).toHaveBeenCalledTimes(2);
    });

    // Simulate switching institution (via Redux dispatch on store isn't needed if we test unmount directly too)
    unmount();
    expect(unmountSecond).toHaveBeenCalledTimes(1);
    expect(container.innerHTML).toBe('');
  });

  test('unmounts and re-embeds when selectedInstitution id changes', async () => {
    const unmountFirst = jest.fn();
    embedDashboard
      .mockResolvedValueOnce({ unmount: unmountFirst })
      .mockResolvedValueOnce({ unmount: jest.fn() });

    const { store } = renderPage({ selectedInstitution: { id: 10 } });

    await waitFor(() => {
      expect(embedDashboard).toHaveBeenCalledTimes(1);
    });

    act(() => {
      store.dispatch({
        type: 'main/updateSelectedInstitution',
        payload: { id: 20 },
      });
    });

    await waitFor(() => {
      expect(unmountFirst).toHaveBeenCalledTimes(1);
      expect(embedDashboard).toHaveBeenCalledTimes(2);
    });
  });

  test('shows error state without calling embedDashboard when config is missing', () => {
    getConfig.mockReturnValue({
      PSS_SUPERSET_DOMAIN: '',
      PSS_CLASS_INSIGHTS_EMBEDDED_DASHBOARD_UUID: '',
    });

    const { getByTestId, getByText } = renderPage();

    expect(embedDashboard).not.toHaveBeenCalled();
    expect(getByTestId('class-insights-error')).toBeInTheDocument();
    expect(getByText('Class Insights is not configured for this environment.')).toBeInTheDocument();
  });

  test('shows error state when class is not found for the selected institution', () => {
    useGetClassesByCourseQuery.mockReturnValue({
      data: [],
      isFetching: false,
      isError: false,
    });

    const { getByTestId, getByText } = renderPage();

    expect(embedDashboard).not.toHaveBeenCalled();
    expect(getByTestId('class-insights-error')).toBeInTheDocument();
    expect(getByText('We could not find this class for the selected institution.')).toBeInTheDocument();
  });

  test('renders error with retry and logs sanitized metadata when token/embed fails', async () => {
    const failure = Object.assign(new Error('secret-token-should-not-be-logged'), {
      response: { status: 503 },
      code: 'ERR_BAD_RESPONSE',
    });
    embedDashboard
      .mockRejectedValueOnce(failure)
      .mockResolvedValueOnce({ unmount: mockUnmount });

    const { findByTestId, getByText } = renderPage();

    expect(await findByTestId('class-insights-error')).toBeInTheDocument();
    expect(getByText('Unable to load Class Insights right now. Please try again.')).toBeInTheDocument();
    expect(logError).toHaveBeenCalledWith(
      'Failed to embed Class Insights dashboard.',
      {
        classId: 101,
        status: 503,
        code: 'ERR_BAD_RESPONSE',
      },
    );

    fireEvent.click(getByText('Retry'));

    await waitFor(() => {
      expect(embedDashboard).toHaveBeenCalledTimes(2);
    });
  });

  test('unmounts dashboard if embedDashboard resolves after component unmount', async () => {
    let resolveEmbed;
    const lateUnmount = jest.fn();
    embedDashboard.mockReturnValue(new Promise((resolve) => {
      resolveEmbed = resolve;
    }));

    const { unmount } = renderPage();

    await waitFor(() => {
      expect(embedDashboard).toHaveBeenCalledTimes(1);
    });

    unmount();
    await act(async () => {
      resolveEmbed({ unmount: lateUnmount });
    });

    await waitFor(() => {
      expect(lateUnmount).toHaveBeenCalledTimes(1);
    });
  });

  test('navigates back through history without looping back to insights from class page', async () => {
    const originalState = window.history.state;
    window.history.replaceState({ idx: 2 }, '');

    const MockClassPage = () => {
      const navigate = useNavigate();
      return (
        <div>
          <span>Mock Class Page</span>
          <button type="button" onClick={() => navigate(-1)}>Class Back</button>
        </div>
      );
    };

    try {
      const encodedCourse = encodeURIComponent(courseId);
      const encodedClass = encodeURIComponent(classId1);
      const { getByLabelText, getByText } = renderWithProviders(
        <Routes>
          <Route path="/classes" element={<div>Mock Classes List</div>} />
          <Route path="/courses/:courseId/:classId" element={<MockClassPage />} />
          <Route path={routePath} element={<ClassInsightsPage />} />
        </Routes>,
        {
          preloadedState: { main: { selectedInstitution: { id: 10 } } },
          initialEntries: [
            '/classes?institutionId=10',
            `/courses/${encodedCourse}/${encodedClass}?institutionId=10`,
            `/courses/${encodedCourse}/${encodedClass}/insights?institutionId=10`,
          ],
        },
      );

      fireEvent.click(getByLabelText('Back to class'));
      expect(getByText('Mock Class Page')).toBeInTheDocument();

      fireEvent.click(getByText('Class Back'));
      expect(getByText('Mock Classes List')).toBeInTheDocument();
    } finally {
      window.history.replaceState(originalState, '');
    }
  });

  test('falls back to replacing with the class page URL when opened directly with no prior history', async () => {
    const originalState = window.history.state;
    window.history.replaceState({ idx: 0 }, '');

    try {
      const encodedCourse = encodeURIComponent(courseId);
      const encodedClass = encodeURIComponent(classId1);
      const { getByLabelText, getByText } = renderWithProviders(
        <Routes>
          <Route path="/courses/:courseId/:classId" element={<div>Mock Class Page</div>} />
          <Route path={routePath} element={<ClassInsightsPage />} />
        </Routes>,
        {
          preloadedState: { main: { selectedInstitution: { id: 10 } } },
          initialEntries: [
            `/courses/${encodedCourse}/${encodedClass}/insights?institutionId=10`,
          ],
        },
      );

      fireEvent.click(getByLabelText('Back to class'));
      expect(getByText('Mock Class Page')).toBeInTheDocument();
    } finally {
      window.history.replaceState(originalState, '');
    }
  });

  test('expands embed container height using getScrollSize so the dashboard scrolls with the page', async () => {
    const getScrollSize = jest.fn().mockResolvedValue({ width: 1200, height: 1840 });
    embedDashboard.mockResolvedValue({ unmount: mockUnmount, getScrollSize });

    const { getByTestId } = renderPage();

    await waitFor(() => {
      expect(getScrollSize).toHaveBeenCalled();
      expect(getByTestId('class-insights-embed-container')).toHaveStyle({ height: '1840px' });
    });
  });
});

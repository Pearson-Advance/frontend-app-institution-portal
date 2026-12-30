/* eslint-disable react/prop-types */
import React from 'react';
import { getConfig } from '@edx/frontend-platform';
import { getUserRoles } from 'react-paragon-topaz';

import Main from 'features/Main';
import { renderWithProviders } from 'test-utils';
import { RequestStatus } from 'features/constants';
import { getInstitutionName } from 'features/Main/data/api';
import { getSupersetAnalyticsStatus } from 'features/Classes/data/api';

jest.mock('@edx/frontend-platform', () => ({
  ...jest.requireActual('@edx/frontend-platform'),
  getConfig: jest.fn(),
}));

jest.mock('@edx/frontend-platform/logging', () => ({
  logError: jest.fn(),
}));

jest.mock('@pearsonedunext/frontend-component-cookie-policy-banner', () => function MockBanner() {
  return null;
});

jest.mock('features/Main/Header', () => ({ Header: () => <div data-testid="header" /> }));
jest.mock('features/Main/Footer', () => ({ Footer: () => <div data-testid="footer" /> }));
jest.mock('features/Main/Sidebar', () => ({ Sidebar: () => <div data-testid="sidebar" /> }));
jest.mock('features/Main/InstitutionSelector', () => function MockSelector() {
  return <div data-testid="institution-selector" />;
});
jest.mock('features/Dashboard/DashboardPage', () => function MockDashboard() {
  return <div data-testid="dashboard-page">Dashboard</div>;
});
jest.mock('features/Classes/Class/ClassInsightsPage', () => function MockClassInsightsPage() {
  return <div data-testid="class-insights-page">Class Insights</div>;
});

jest.mock('features/Main/data/api', () => ({
  getInstitutionName: jest.fn(),
}));

jest.mock('features/Classes/data/api', () => ({
  ...jest.requireActual('features/Classes/data/api'),
  getSupersetAnalyticsStatus: jest.fn(),
}));

jest.mock('react-paragon-topaz', () => ({
  Banner: () => null,
  USER_ROLES: {
    GLOBAL_STAFF: 'GLOBAL_STAFF',
    INSTITUTION_ADMIN: 'INSTITUTION_ADMIN',
  },
  getUserRoles: jest.fn(() => ['INSTITUTION_ADMIN']),
  sortAlphabetically: (arr) => arr,
}));

const insightsUrl = '/courses/course-v1%3APX%2BCS101%2B2026/ccx-v1%3APX%2BCS101%2B2026%2Bccx%401/insights?institutionId=1';

describe('Main Class Insights route guard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getUserRoles.mockReturnValue(['INSTITUTION_ADMIN']);
    getConfig.mockReturnValue({
      PSS_ENABLE_CLASS_INSIGHTS: true,
      MAINTENANCE_BANNER_TEXT: '',
    });
  });

  test('does not prematurely redirect while analytics-status is still loading', async () => {
    let resolveAnalytics;
    getInstitutionName.mockResolvedValue({
      data: [{ id: 1, name: 'Inst A', has_class_insights: true }],
    });
    getSupersetAnalyticsStatus.mockReturnValue(new Promise((resolve) => {
      resolveAnalytics = resolve;
    }));

    const { queryByTestId, findByTestId } = renderWithProviders(<Main />, {
      preloadedState: {
        main: {
          institution: { data: [{ id: 1, name: 'Inst A', hasClassInsights: true }], status: RequestStatus.SUCCESS },
          analyticsStatus: { classInsightsEnabled: false, status: RequestStatus.INITIAL },
          selectedInstitution: { id: 1, hasClassInsights: true },
          activeTab: 'courses',
        },
      },
      initialEntries: [insightsUrl],
    });

    expect(queryByTestId('dashboard-page')).not.toBeInTheDocument();
    expect(queryByTestId('class-insights-page')).not.toBeInTheDocument();

    resolveAnalytics({ data: { enabled: false, class_insights_enabled: true } });

    expect(await findByTestId('class-insights-page')).toBeInTheDocument();
    expect(queryByTestId('dashboard-page')).not.toBeInTheDocument();
  });

  test('redirects to dashboard when switching from enabled institution to disabled institution', async () => {
    getInstitutionName.mockResolvedValue({
      data: [
        { id: 1, name: 'Inst A', has_class_insights: true },
        { id: 2, name: 'Inst B', has_class_insights: false },
      ],
    });
    getSupersetAnalyticsStatus.mockResolvedValue({
      data: { enabled: false, class_insights_enabled: true },
    });

    const { store, findByTestId } = renderWithProviders(<Main />, {
      preloadedState: {
        main: {
          institution: {
            data: [
              { id: 1, name: 'Inst A', hasClassInsights: true },
              { id: 2, name: 'Inst B', hasClassInsights: false },
            ],
            status: RequestStatus.SUCCESS,
          },
          analyticsStatus: { classInsightsEnabled: true, status: RequestStatus.SUCCESS },
          selectedInstitution: { id: 1, hasClassInsights: true },
          activeTab: 'courses',
        },
      },
      initialEntries: [insightsUrl],
    });

    expect(await findByTestId('class-insights-page')).toBeInTheDocument();

    store.dispatch({
      type: 'main/updateSelectedInstitution',
      payload: { id: 2, hasClassInsights: false },
    });

    expect(await findByTestId('dashboard-page')).toBeInTheDocument();
  });

  test('does not fetch analytics-status when PSS_ENABLE_CLASS_INSIGHTS is disabled', async () => {
    getConfig.mockReturnValue({
      PSS_ENABLE_CLASS_INSIGHTS: false,
      MAINTENANCE_BANNER_TEXT: '',
    });
    getInstitutionName.mockResolvedValue({
      data: [{ id: 1, name: 'Inst A', has_class_insights: true }],
    });

    const { findByTestId } = renderWithProviders(<Main />, {
      preloadedState: {
        main: {
          institution: { data: [{ id: 1, name: 'Inst A', hasClassInsights: true }], status: RequestStatus.SUCCESS },
          analyticsStatus: { classInsightsEnabled: false, status: RequestStatus.INITIAL },
          selectedInstitution: { id: 1, hasClassInsights: true },
          activeTab: 'courses',
        },
      },
      initialEntries: [insightsUrl],
    });

    expect(await findByTestId('dashboard-page')).toBeInTheDocument();
    expect(getSupersetAnalyticsStatus).not.toHaveBeenCalled();
  });
});

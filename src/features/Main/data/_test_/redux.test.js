import MockAdapter from 'axios-mock-adapter';
import { getAuthenticatedHttpClient } from '@edx/frontend-platform/auth';
import { initializeMockApp } from '@edx/frontend-platform/testing';
import { fetchAnalyticsStatus, fetchInstitutionData } from 'features/Main/data/thunks';
import { updateActiveTab } from 'features/Main/data/slice';
import { executeThunk } from 'test-utils';
import { initializeStore } from 'store';

let axiosMock;
let store;

describe('Instructors redux tests', () => {
  beforeEach(() => {
    initializeMockApp({
      authenticatedUser: {
        userId: 1,
        username: 'testuser',
        administrator: true,
        roles: [],
      },
    });
    axiosMock = new MockAdapter(getAuthenticatedHttpClient());

    store = initializeStore();
  });

  afterEach(() => {
    axiosMock.reset();
  });

  test('successful fetch instructors data', async () => {
    const institutionApiUrl = `${process.env.COURSE_OPERATIONS_API_V2_BASE_URL}/institutions/?limit=false`;
    const mockResponse = [
      {
        id: 1,
        name: 'Institution1',
        shortName: 'Inst1',
        active: true,
      },
    ];
    axiosMock.onGet(institutionApiUrl)
      .reply(200, mockResponse);

    expect(store.getState().main.institution.status)
      .toEqual('loading');

    await executeThunk(fetchInstitutionData(), store.dispatch, store.getState);

    expect(store.getState().main.institution.data)
      .toEqual(mockResponse);

    expect(store.getState().main.institution.status)
      .toEqual('success');
  });

  test('update active tab', () => {
    const newActiveTab = 'courses';

    store.dispatch(updateActiveTab(newActiveTab));
    expect(store.getState().main.activeTab).toEqual(newActiveTab);
  });

  test('successful fetch analytics status sets classInsightsEnabled', async () => {
    const statusUrl = `${process.env.LMS_BASE_URL}/pearson_course_operation/api/v2/classes/analytics-status/`;
    axiosMock.onGet(statusUrl).reply(200, {
      enabled: false,
      class_insights_enabled: true,
    });

    expect(store.getState().main.analyticsStatus.status).toEqual('initial');

    await executeThunk(fetchAnalyticsStatus(), store.dispatch, store.getState);

    expect(store.getState().main.analyticsStatus).toEqual({
      classInsightsEnabled: true,
      status: 'success',
    });
  });

  test('failed fetch analytics status fails closed to false', async () => {
    const statusUrl = `${process.env.LMS_BASE_URL}/pearson_course_operation/api/v2/classes/analytics-status/`;
    axiosMock.onGet(statusUrl).reply(500);

    await executeThunk(fetchAnalyticsStatus(), store.dispatch, store.getState);

    expect(store.getState().main.analyticsStatus).toEqual({
      classInsightsEnabled: false,
      status: 'error',
    });
  });
});

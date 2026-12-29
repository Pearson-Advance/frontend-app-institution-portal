import { configureStore } from '@reduxjs/toolkit';
import { waitFor } from '@testing-library/react';
import { sessionsApi } from 'features/Sessions/data/sessionsApi';
import { studentsApi } from 'features/Students/data/studentsApi';
import { getAuthenticatedHttpClient } from '@edx/frontend-platform/auth';
import { getConfig } from '@edx/frontend-platform';
import { programsApi } from 'features/Programs/data/programsApi';
import {
  handleNewSession,
  enrollStudentToSession,
  handleUpdateSession,
  handleDeleteSession,
  retrySessionCreation,
  retryRunEnrollment,
  unenrollRunEnrollment,
  getSessionClasses,
} from 'features/Sessions/data/api';

jest.mock('features/Sessions/data/api', () => ({
  ...jest.requireActual('features/Sessions/data/api'),
  handleNewSession: jest.fn(),
  enrollStudentToSession: jest.fn(),
  handleUpdateSession: jest.fn(),
  handleDeleteSession: jest.fn(),
  retrySessionCreation: jest.fn(),
  retryRunEnrollment: jest.fn(),
  unenrollRunEnrollment: jest.fn(),
}));

jest.mock('@edx/frontend-platform/auth', () => ({
  getAuthenticatedHttpClient: jest.fn(),
}));

jest.mock('@edx/frontend-platform', () => ({
  ...jest.requireActual('@edx/frontend-platform'),
  getConfig: jest.fn(),
}));

const setupStore = () => {
  const actions = [];
  const recordActions = () => (next) => (action) => {
    actions.push(action);
    return next(action);
  };

  const store = configureStore({
    reducer: {
      [sessionsApi.reducerPath]: sessionsApi.reducer,
      [studentsApi.reducerPath]: studentsApi.reducer,
      [programsApi.reducerPath]: programsApi.reducer,
    },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(
      recordActions,
      sessionsApi.middleware,
      studentsApi.middleware,
      programsApi.middleware,
    ),
  });

  const studentsClassInvalidations = () => actions.filter(
    (action) => studentsApi.util.invalidateTags.match(action)
      && action.payload.includes('StudentsClass'),
  );

  const programInvalidations = () => actions.filter(
    (action) => programsApi.util.invalidateTags.match(action)
      && action.payload.includes('ProgramDetail')
      && action.payload.includes('Programs'),
  );

  return { store, studentsClassInvalidations, programInvalidations };
};

describe('sessionsApi enrollStudentInSession', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('invalidates student and program data after a successful enrollment', async () => {
    enrollStudentToSession.mockResolvedValue({
      data: { results: [{ identifier: 'a@example.com', status: 'completed' }] },
    });
    const { store, studentsClassInvalidations, programInvalidations } = setupStore();

    const result = await store.dispatch(
      sessionsApi.endpoints.enrollStudentInSession.initiate({
        offeringRunId: 'run-1',
        data: { identifiers: 'a@example.com' },
      }),
    );

    expect(result.data.results).toHaveLength(1);
    expect(enrollStudentToSession).toHaveBeenCalledWith('run-1', { identifiers: 'a@example.com' });
    expect(studentsClassInvalidations()).toHaveLength(1);
    expect(programInvalidations()).toHaveLength(1);
  });

  test('does not invalidate StudentsClass when the enrollment fails', async () => {
    enrollStudentToSession.mockRejectedValue({
      message: 'Request failed',
      response: { status: 400, data: { detail: 'Nope' } },
    });
    const { store, studentsClassInvalidations, programInvalidations } = setupStore();

    const result = await store.dispatch(
      sessionsApi.endpoints.enrollStudentInSession.initiate({
        offeringRunId: 'run-1',
        data: { identifiers: 'a@example.com' },
      }),
    );

    expect(result.error).toEqual({
      status: 400,
      data: { detail: 'Nope' },
      message: 'Request failed',
    });
    expect(studentsClassInvalidations()).toHaveLength(0);
    expect(programInvalidations()).toHaveLength(0);
  });
});

describe('sessionsApi updateSession', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('sends the session id and editable fields', async () => {
    handleUpdateSession.mockResolvedValue({ data: { id: 'run-1', name: 'New name' } });
    const { store } = setupStore();
    const data = { name: 'New name', start_date: '2026-12-01T00:00:00Z' };

    const result = await store.dispatch(
      sessionsApi.endpoints.updateSession.initiate({ sessionId: 'run-1', data }),
    );

    expect(handleUpdateSession).toHaveBeenCalledWith('run-1', data);
    expect(result.data).toEqual({ id: 'run-1', name: 'New name' });
  });

  test('returns status and backend errors on failure', async () => {
    handleUpdateSession.mockRejectedValue({
      message: 'Request failed',
      response: { status: 400, data: { name: ['A session with this name already exists.'] } },
    });
    const { store } = setupStore();

    const result = await store.dispatch(
      sessionsApi.endpoints.updateSession.initiate({ sessionId: 'run-1', data: { name: 'Dup' } }),
    );

    expect(result.error).toEqual({
      status: 400,
      data: { name: ['A session with this name already exists.'] },
      message: 'Request failed',
    });
  });
});

describe('sessionsApi deleteSession', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('deletes the session and invalidates StudentsClass', async () => {
    handleDeleteSession.mockResolvedValue({ data: '' });
    const { store, studentsClassInvalidations } = setupStore();

    const result = await store.dispatch(
      sessionsApi.endpoints.deleteSession.initiate('run-1'),
    );

    expect(handleDeleteSession).toHaveBeenCalledWith('run-1');
    expect(result.error).toBeUndefined();
    expect(studentsClassInvalidations()).toHaveLength(1);
  });

  test('returns the 409 payload when a learner has a launched lab', async () => {
    const conflict = {
      detail: 'Cannot delete this session.',
      students_with_active_labs: ['a@example.com'],
    };
    handleDeleteSession.mockRejectedValue({
      message: 'Request failed',
      response: { status: 409, data: conflict },
    });
    const { store, studentsClassInvalidations } = setupStore();

    const result = await store.dispatch(
      sessionsApi.endpoints.deleteSession.initiate('run-1'),
    );

    expect(result.error).toEqual({ status: 409, data: conflict, message: 'Request failed' });
    expect(studentsClassInvalidations()).toHaveLength(0);
  });
});

describe('sessionsApi program data invalidation', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test.each([
    ['addSession', handleNewSession, { name: 'New' }],
    ['updateSession', handleUpdateSession, { sessionId: 'run-1', data: { name: 'Renamed' } }],
    ['deleteSession', handleDeleteSession, 'run-1'],
    ['retrySession', retrySessionCreation, 'run-1'],
  ])('%s invalidates ProgramDetail and Programs on success', async (endpoint, apiFn, args) => {
    apiFn.mockResolvedValue({ data: {} });
    const { store, programInvalidations } = setupStore();

    await store.dispatch(sessionsApi.endpoints[endpoint].initiate(args));

    expect(programInvalidations()).toHaveLength(1);
  });

  test.each([
    ['addSession', handleNewSession, { name: 'New' }],
    ['updateSession', handleUpdateSession, { sessionId: 'run-1', data: { name: 'Renamed' } }],
    ['deleteSession', handleDeleteSession, 'run-1'],
    ['retrySession', retrySessionCreation, 'run-1'],
  ])('%s does not invalidate program data on failure', async (endpoint, apiFn, args) => {
    apiFn.mockRejectedValue({ message: 'Request failed', response: { status: 400, data: {} } });
    const { store, programInvalidations } = setupStore();

    await store.dispatch(sessionsApi.endpoints[endpoint].initiate(args));

    expect(programInvalidations()).toHaveLength(0);
  });
});

describe('sessionsApi retrySession', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('retries the session and returns the camelCased run', async () => {
    retrySessionCreation.mockResolvedValue({
      data: { id: 7, status: 'active', offering_name: 'Program' },
    });
    const { store } = setupStore();

    const result = await store.dispatch(sessionsApi.endpoints.retrySession.initiate(7));

    expect(retrySessionCreation).toHaveBeenCalledWith(7);
    expect(result.data).toEqual({ id: 7, status: 'active', offeringName: 'Program' });
  });

  test('returns status and backend errors on failure', async () => {
    retrySessionCreation.mockRejectedValue({
      message: 'Request failed',
      response: { status: 400, data: { detail: 'The Run is already active.' } },
    });
    const { store } = setupStore();

    const result = await store.dispatch(sessionsApi.endpoints.retrySession.initiate(7));

    expect(result.error).toEqual({
      status: 400,
      data: { detail: 'The Run is already active.' },
      message: 'Request failed',
    });
  });
});

describe('sessionsApi getSessionClasses', () => {
  const httpGet = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    getConfig.mockReturnValue({ COURSE_OPERATIONS_API_V2_BASE_URL: 'http://api/v2' });
    getAuthenticatedHttpClient.mockReturnValue({ get: httpGet });
  });

  test('requests the classes of the session filtered by offering run without pagination', () => {
    httpGet.mockResolvedValue({ data: [] });

    getSessionClasses('inst-1', '42');

    expect(httpGet).toHaveBeenCalledWith('http://api/v2/classes/', {
      params: { institution_id: 'inst-1', offering_run_id: '42', limit: false },
    });
  });

  test('camelCases the classes and keeps the API order', async () => {
    httpGet.mockResolvedValue({
      data: [
        { class_id: 'ccx-2', class_name: 'First', offering_sequence: 1 },
        { class_id: 'ccx-1', class_name: 'Second', offering_sequence: 2 },
      ],
    });
    const { store } = setupStore();

    const result = await store.dispatch(
      sessionsApi.endpoints.getSessionClasses.initiate({ institutionId: 'inst-1', sessionId: '42' }),
    );

    expect(result.data).toEqual({
      count: 2,
      results: [
        { classId: 'ccx-2', className: 'First', offeringSequence: 1 },
        { classId: 'ccx-1', className: 'Second', offeringSequence: 2 },
      ],
    });
  });

  test('supports paginated responses', async () => {
    httpGet.mockResolvedValue({ data: { count: 1, results: [{ class_id: 'ccx-1' }] } });
    const { store } = setupStore();

    const result = await store.dispatch(
      sessionsApi.endpoints.getSessionClasses.initiate({ institutionId: 'inst-1', sessionId: '42' }),
    );

    expect(result.data).toEqual({ count: 1, results: [{ classId: 'ccx-1' }] });
  });

  test('returns the status and message on error', async () => {
    httpGet.mockRejectedValue({ message: 'Not found', response: { status: 404 } });
    const { store } = setupStore();

    const result = await store.dispatch(
      sessionsApi.endpoints.getSessionClasses.initiate({ institutionId: 'inst-1', sessionId: '42' }),
    );

    expect(result.error).toEqual({ status: 404, message: 'Not found' });
  });

  test('refetches the classes after retrying the session creation', async () => {
    httpGet.mockResolvedValue({ data: [] });
    retrySessionCreation.mockResolvedValue({ data: { id: 42, status: 'active' } });
    const { store } = setupStore();

    store.dispatch(
      sessionsApi.endpoints.getSessionClasses.initiate({ institutionId: 'inst-1', sessionId: '42' }),
    );
    await waitFor(() => expect(httpGet).toHaveBeenCalledTimes(1));

    await store.dispatch(sessionsApi.endpoints.retrySession.initiate(42));

    await waitFor(() => expect(httpGet).toHaveBeenCalledTimes(2));
  });
});

describe('sessionsApi retryRunEnrollment', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('retries the run enrollment, returns it camelCased and invalidates StudentsClass', async () => {
    retryRunEnrollment.mockResolvedValue({
      data: { id: 502, offering_run_id: 42, fanout_status: 'completed' },
    });
    const { store, studentsClassInvalidations } = setupStore();

    const result = await store.dispatch(sessionsApi.endpoints.retryRunEnrollment.initiate(502));

    expect(retryRunEnrollment).toHaveBeenCalledWith(502);
    expect(result.data).toEqual({ id: 502, offeringRunId: 42, fanoutStatus: 'completed' });
    expect(studentsClassInvalidations()).toHaveLength(1);
  });

  test('returns status and backend errors on failure', async () => {
    retryRunEnrollment.mockRejectedValue({
      message: 'Request failed',
      response: { status: 400, data: { detail: 'The enrollment is already completed.' } },
    });
    const { store, studentsClassInvalidations } = setupStore();

    const result = await store.dispatch(sessionsApi.endpoints.retryRunEnrollment.initiate(502));

    expect(result.error).toEqual({
      status: 400,
      data: { detail: 'The enrollment is already completed.' },
      message: 'Request failed',
    });
    expect(studentsClassInvalidations()).toHaveLength(0);
  });
});

describe('retryRunEnrollment api', () => {
  test('posts to the run enrollment retry endpoint without a body', async () => {
    const { retryRunEnrollment: realRetry } = jest.requireActual('features/Sessions/data/api');
    const httpPost = jest.fn().mockResolvedValue({ data: {} });
    getConfig.mockReturnValue({ COURSE_OPERATIONS_API_V2_BASE_URL: 'http://api/v2' });
    getAuthenticatedHttpClient.mockReturnValue({ post: httpPost });

    await realRetry(502);

    expect(httpPost).toHaveBeenCalledWith('http://api/v2/offering-run-enrollments/502/retry/');
  });
});

describe('unenrollRunEnrollment api', () => {
  test('posts to the run enrollment unenroll endpoint without a body', async () => {
    const { unenrollRunEnrollment: realUnenroll } = jest.requireActual('features/Sessions/data/api');
    const httpPost = jest.fn().mockResolvedValue({ data: {} });
    getConfig.mockReturnValue({ COURSE_OPERATIONS_API_V2_BASE_URL: 'http://api/v2' });
    getAuthenticatedHttpClient.mockReturnValue({ post: httpPost });

    await realUnenroll(502);

    expect(httpPost).toHaveBeenCalledWith('http://api/v2/offering-run-enrollments/502/unenroll/');
  });
});

describe('sessionsApi unenrollRunEnrollment', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('unenrolls the learner, returns the enrollment camelCased and invalidates StudentsClass', async () => {
    unenrollRunEnrollment.mockResolvedValue({
      data: {
        id: 502, offering_run_id: 42, is_active: false, fanout_status: 'completed',
      },
    });
    const { store, studentsClassInvalidations } = setupStore();

    const result = await store.dispatch(sessionsApi.endpoints.unenrollRunEnrollment.initiate(502));

    expect(unenrollRunEnrollment).toHaveBeenCalledWith(502);
    expect(result.data).toEqual({
      id: 502, offeringRunId: 42, isActive: false, fanoutStatus: 'completed',
    });
    expect(studentsClassInvalidations()).toHaveLength(1);
  });

  test('returns the camelCased classes with launched labs on a conflict and does not invalidate StudentsClass', async () => {
    unenrollRunEnrollment.mockRejectedValue({
      message: 'Request failed',
      response: {
        status: 409,
        data: {
          detail: 'The learner launched a lab.',
          code: 'unenroll_offering_run_conflict',
          classes_with_launched_labs: [{
            class_id: 'ccx-v1:1',
            class_name: 'Class A',
            course_name: 'Course A',
            student_name: 'Luis',
            student_email: 'luis@example.com',
            lab_type: 'LTI',
          }],
        },
      },
    });
    const { store, studentsClassInvalidations } = setupStore();

    const result = await store.dispatch(sessionsApi.endpoints.unenrollRunEnrollment.initiate(502));

    expect(result.error).toEqual({
      status: 409,
      message: 'Request failed',
      data: {
        detail: 'The learner launched a lab.',
        code: 'unenroll_offering_run_conflict',
        classesWithLaunchedLabs: [{
          classId: 'ccx-v1:1',
          className: 'Class A',
          courseName: 'Course A',
          studentName: 'Luis',
          studentEmail: 'luis@example.com',
          labType: 'LTI',
        }],
      },
    });
    expect(studentsClassInvalidations()).toHaveLength(0);
  });

  test('invalidates StudentsClass when the unenrollment is incomplete', async () => {
    unenrollRunEnrollment.mockRejectedValue({
      message: 'Request failed',
      response: {
        status: 409,
        data: {
          detail: 'A class blocked the unenrollment.',
          code: 'unenroll_offering_run_incomplete',
          run_enrollment: { id: 502, fanout_status: 'failed' },
        },
      },
    });
    const { store, studentsClassInvalidations } = setupStore();

    const result = await store.dispatch(sessionsApi.endpoints.unenrollRunEnrollment.initiate(502));

    expect(result.error.data).toEqual({
      detail: 'A class blocked the unenrollment.',
      code: 'unenroll_offering_run_incomplete',
      runEnrollment: { id: 502, fanoutStatus: 'failed' },
    });
    expect(studentsClassInvalidations()).toHaveLength(1);
  });
});

describe('sessionsApi getFailedRunEnrollments', () => {
  const httpGet = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    getConfig.mockReturnValue({ COURSE_OPERATIONS_API_V2_BASE_URL: 'http://api/v2' });
    getAuthenticatedHttpClient.mockReturnValue({ get: httpGet });
  });

  test('requests the active failed enrollments of the session without pagination', async () => {
    httpGet.mockResolvedValue({
      data: [{
        id: 51, offering_run_id: 42, username: 'luis', email: 'luis@example.com', fanout_status: 'failed',
      }],
    });
    const { store } = setupStore();

    const result = await store.dispatch(
      sessionsApi.endpoints.getFailedRunEnrollments.initiate({ offeringRunId: 42 }),
    );

    expect(httpGet).toHaveBeenCalledWith('http://api/v2/offering-run-enrollments/', {
      params: {
        offering_run_id: 42, fanout_status: 'failed', is_active: true, limit: false,
      },
    });
    expect(result.data).toEqual({
      results: [{
        id: 51, offeringRunId: 42, username: 'luis', email: 'luis@example.com', fanoutStatus: 'failed',
      }],
      count: 1,
    });
  });

  test('supports paginated responses', async () => {
    httpGet.mockResolvedValue({ data: { results: [{ id: 51 }], count: 1 } });
    const { store } = setupStore();

    const result = await store.dispatch(
      sessionsApi.endpoints.getFailedRunEnrollments.initiate({ offeringRunId: 42 }),
    );

    expect(result.data).toEqual({ results: [{ id: 51 }], count: 1 });
  });

  test('refetches the failed enrollments after a retry, even when it fails', async () => {
    httpGet.mockResolvedValue({ data: [] });
    retryRunEnrollment.mockRejectedValue({ response: { status: 400, data: {} } });
    const { store } = setupStore();

    store.dispatch(sessionsApi.endpoints.getFailedRunEnrollments.initiate({ offeringRunId: 42 }));
    await waitFor(() => expect(httpGet).toHaveBeenCalledTimes(1));

    await store.dispatch(sessionsApi.endpoints.retryRunEnrollment.initiate(51));

    await waitFor(() => expect(httpGet).toHaveBeenCalledTimes(2));
  });
});

describe('sessionsApi getSessionEnrollments', () => {
  const httpGet = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    getConfig.mockReturnValue({ COURSE_OPERATIONS_API_V2_BASE_URL: 'http://api/v2' });
    getAuthenticatedHttpClient.mockReturnValue({ get: httpGet });
  });

  test('requests the active enrollments of the session, paginated', async () => {
    httpGet.mockResolvedValue({
      data: {
        count: 1,
        num_pages: 1,
        current_page: 1,
        results: [{
          id: 41, offering_run_id: 8, username: 'jdoe', email: 'jdoe@example.com', fanout_status: 'completed',
        }],
      },
    });
    const { store } = setupStore();

    const result = await store.dispatch(
      sessionsApi.endpoints.getSessionEnrollments.initiate({ offeringRunId: 8, page: 2 }),
    );

    expect(httpGet).toHaveBeenCalledWith('http://api/v2/offering-run-enrollments/', {
      params: {
        offering_run_id: 8, page: 2, limit: true, page_size: 200, is_active: true,
      },
    });
    expect(result.data).toEqual({
      count: 1,
      numPages: 1,
      currentPage: 1,
      results: [{
        id: 41, offeringRunId: 8, username: 'jdoe', email: 'jdoe@example.com', fanoutStatus: 'completed',
      }],
    });
  });

  test('returns the error status when the request fails', async () => {
    httpGet.mockRejectedValue({ response: { status: 403 }, message: 'Forbidden' });
    const { store } = setupStore();

    const result = await store.dispatch(
      sessionsApi.endpoints.getSessionEnrollments.initiate({ offeringRunId: 8 }),
    );

    expect(result.error).toEqual({ status: 403, message: 'Forbidden' });
  });

  test('refetches the roster after enrolling students', async () => {
    httpGet.mockResolvedValue({ data: { results: [], count: 0 } });
    enrollStudentToSession.mockResolvedValue({ data: {} });
    const { store } = setupStore();

    const subscription = store.dispatch(
      sessionsApi.endpoints.getSessionEnrollments.initiate({ offeringRunId: 8 }),
    );
    await subscription;
    expect(httpGet).toHaveBeenCalledTimes(1);

    await store.dispatch(sessionsApi.endpoints.enrollStudentInSession.initiate({
      offeringRunId: 8, data: { identifiers: ['jdoe'] },
    }));

    await waitFor(() => expect(httpGet).toHaveBeenCalledTimes(2));
    subscription.unsubscribe();
  });
});

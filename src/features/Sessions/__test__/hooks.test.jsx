import { renderHook, act } from '@testing-library/react';
import { logError } from '@edx/frontend-platform/logging';

import * as sessionsApiModule from 'features/Sessions/data/sessionsApi';
import {
  useEditSession,
  useCreateSession,
  useRetrySession,
  getUpdateSessionErrorMessage,
  getRetrySessionErrorMessage,
} from 'features/Sessions/hooks';

jest.mock('@edx/frontend-platform/logging', () => ({
  logError: jest.fn(),
}));

const mockNavigate = jest.fn();

jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => mockNavigate,
}));

jest.mock('hooks', () => ({
  useInstitutionIdQueryParam: () => (url) => `${url}&institutionId=3`,
}));

const DUPLICATED_NAME = 'This Institution already has a Run with that name for this Offering.';

describe('useEditSession', () => {
  const mockUpdateSession = jest.fn();
  const onShowToast = jest.fn();
  const onClose = jest.fn();

  const renderEditHook = () => renderHook(() => useEditSession({
    sessionId: 'run-1',
    onShowToast,
    onClose,
  }));

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(sessionsApiModule, 'useUpdateSessionMutation').mockReturnValue([
      mockUpdateSession,
      { isLoading: false },
    ]);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('exposes the loading state of the update mutation', () => {
    sessionsApiModule.useUpdateSessionMutation.mockReturnValue([mockUpdateSession, { isLoading: true }]);

    const { result } = renderEditHook();

    expect(result.current.isLoading).toBe(true);
  });

  test('sends only name and start date, shows a toast and closes on success', async () => {
    mockUpdateSession.mockReturnValue({ unwrap: jest.fn().mockResolvedValue({}) });
    const { result } = renderEditHook();

    await act(() => result.current.handleSubmit({ sessionName: '  Renamed  ', startDate: '2026-04-15' }));

    expect(mockUpdateSession).toHaveBeenCalledWith({
      sessionId: 'run-1',
      data: { name: 'Renamed', start_date: '2026-04-15T00:00:00Z' },
    });
    expect(onShowToast).toHaveBeenCalledWith('Session updated successfully.');
    expect(onClose).toHaveBeenCalled();
  });

  test('omits start_date when the date is empty', async () => {
    mockUpdateSession.mockReturnValue({ unwrap: jest.fn().mockResolvedValue({}) });
    const { result } = renderEditHook();

    await act(() => result.current.handleSubmit({ sessionName: 'Renamed', startDate: '' }));

    expect(mockUpdateSession).toHaveBeenCalledWith({ sessionId: 'run-1', data: { name: 'Renamed' } });
  });

  test('keeps the modal open and shows the API error on failure', async () => {
    const apiError = { status: 400, data: { name: [DUPLICATED_NAME] } };
    mockUpdateSession.mockReturnValue({ unwrap: jest.fn().mockRejectedValue(apiError) });
    const { result } = renderEditHook();

    await act(() => result.current.handleSubmit({ sessionName: 'Dup', startDate: '2026-04-15' }));

    expect(logError).toHaveBeenCalledWith(apiError);
    expect(onShowToast).toHaveBeenCalledWith(`Session could not be updated: ${DUPLICATED_NAME}`);
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('getUpdateSessionErrorMessage', () => {
  test('prefixes detail messages', () => {
    expect(getUpdateSessionErrorMessage({ data: { detail: 'Not found.' } }))
      .toBe('Session could not be updated: Not found.');
  });

  test('uses only the generic message for HTML error pages', () => {
    expect(getUpdateSessionErrorMessage({ status: 500, data: '<html><body>Server Error</body></html>' }))
      .toBe('Session could not be updated.');
  });
});

describe('useRetrySession', () => {
  const mockRetrySession = jest.fn();
  const onShowToast = jest.fn();

  const renderRetryHook = () => renderHook(() => useRetrySession({ sessionId: 'run-1', onShowToast }));

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(sessionsApiModule, 'useRetrySessionMutation').mockReturnValue([
      mockRetrySession,
      { isLoading: false },
    ]);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('exposes the loading state of the retry mutation', () => {
    sessionsApiModule.useRetrySessionMutation.mockReturnValue([mockRetrySession, { isLoading: true }]);

    const { result } = renderRetryHook();

    expect(result.current.isLoading).toBe(true);
  });

  test('shows a success toast when the session becomes active', async () => {
    mockRetrySession.mockReturnValue({ unwrap: jest.fn().mockResolvedValue({ status: 'active' }) });
    const { result } = renderRetryHook();

    await act(() => result.current.handleRetry());

    expect(mockRetrySession).toHaveBeenCalledWith('run-1');
    expect(onShowToast).toHaveBeenCalledWith('Session created successfully.');
  });

  test('warns when some classes are still pending after the retry', async () => {
    mockRetrySession.mockReturnValue({ unwrap: jest.fn().mockResolvedValue({ status: 'creation_failed' }) });
    const { result } = renderRetryHook();

    await act(() => result.current.handleRetry());

    expect(onShowToast).toHaveBeenCalledWith('Some course classes still failed to initialize. Please try again later.');
  });

  test('logs and shows the API error on failure', async () => {
    const error = { status: 400, data: { detail: 'The Run is already active.' } };
    mockRetrySession.mockReturnValue({ unwrap: jest.fn().mockRejectedValue(error) });
    const { result } = renderRetryHook();

    await act(() => result.current.handleRetry());

    expect(logError).toHaveBeenCalledWith(error);
    expect(onShowToast).toHaveBeenCalledWith('Session creation could not be retried: The Run is already active.');
  });
});

describe('getRetrySessionErrorMessage', () => {
  test('uses only the generic message when there is no readable reason', () => {
    expect(getRetrySessionErrorMessage({ status: 404, data: '<html></html>' }))
      .toBe('Session creation could not be retried.');
  });
});

describe('useCreateSession', () => {
  const mockAddSession = jest.fn();
  const mockRetrySession = jest.fn();
  const onShowToast = jest.fn();
  const onClose = jest.fn();

  const formData = {
    sessionName: '  Cohorte Marzo 2027  ',
    startDate: '2027-03-01',
    licenseId: '15',
  };

  // Response shapes from POST offering-runs/ (201) and POST offering-runs/{id}/retry/ (200).
  const buildRun = (status, ccxIds) => ({
    id: 42,
    offering_id: 7,
    name: 'Cohorte Marzo 2027',
    institution_id: 3,
    license_id: 15,
    start_date: '2027-03-01T00:00:00Z',
    status,
    classes: ccxIds.map((ccxId, index) => ({
      id: 101 + index, course_id: `course-${index}`, sequence: index + 1, ccx_id: ccxId,
    })),
  });
  const partialFailureRun = buildRun('creation_failed', ['ccx@88', null]);
  const prerequisitesFailureRun = buildRun('creation_failed', ['ccx@90', 'ccx@91']);
  const activeRun = buildRun('active', ['ccx@88', 'ccx@92']);

  const resolveWith = (value) => ({ unwrap: jest.fn().mockResolvedValue(value) });
  const rejectWith = (value) => ({ unwrap: jest.fn().mockRejectedValue(value) });

  const renderCreateHook = () => renderHook(() => useCreateSession({
    offeringId: '7',
    institutionId: 3,
    onShowToast,
    onClose,
  }));

  const createWithFailure = async (result, run = partialFailureRun) => {
    mockAddSession.mockReturnValue(resolveWith(run));
    await act(() => result.current.handleSubmit(formData));
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(sessionsApiModule, 'useAddSessionMutation').mockReturnValue([
      mockAddSession,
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

  test('sends the create body and closes the modal when the session is active', async () => {
    mockAddSession.mockReturnValue(resolveWith(activeRun));
    const { result } = renderCreateHook();

    await act(() => result.current.handleSubmit(formData));

    expect(mockAddSession).toHaveBeenCalledWith({
      offering_id: 7,
      institution_id: 3,
      license_id: 15,
      name: 'Cohorte Marzo 2027',
      start_date: '2027-03-01T00:00:00Z',
    });
    expect(onShowToast).toHaveBeenCalledWith('Session created successfully.');
    expect(onClose).toHaveBeenCalled();
    expect(result.current.isRetryable).toBe(false);
    expect(mockNavigate).toHaveBeenCalledWith('/sessions/42?programId=7&institutionId=3');
  });

  test.each([
    ['some classes have no ccx_id', partialFailureRun],
    ['every class has a ccx_id (prerequisites failure)', prerequisitesFailureRun],
  ])('keeps the modal open in retry mode without a toast on a 201 creation_failed when %s', async (_case, run) => {
    const { result } = renderCreateHook();

    await createWithFailure(result, run);

    expect(result.current.isRetryable).toBe(true);
    expect(result.current.retryMessage).toBe(
      'Session created with issues. Some course classes failed to initialize. Please retry.',
    );
    expect(onShowToast).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  test('retries the failed session and closes the modal when it becomes active', async () => {
    const { result } = renderCreateHook();
    await createWithFailure(result);
    mockRetrySession.mockReturnValue(resolveWith(activeRun));

    await act(() => result.current.handleRetry());

    expect(mockRetrySession).toHaveBeenCalledWith(42);
    expect(onShowToast).toHaveBeenCalledWith('Session created successfully.');
    expect(onClose).toHaveBeenCalled();
    expect(mockNavigate).toHaveBeenCalledWith('/sessions/42?programId=7&institutionId=3');
    expect(result.current.isRetryable).toBe(false);
    expect(result.current.retryMessage).toBe('');
  });

  test('stays in retry mode without a toast when the retry responds 200 but is still creation_failed', async () => {
    const { result } = renderCreateHook();
    await createWithFailure(result);
    mockRetrySession.mockReturnValue(resolveWith(partialFailureRun));

    await act(() => result.current.handleRetry());

    expect(result.current.isRetryable).toBe(true);
    expect(result.current.retryMessage).toBe(
      'Some course classes still failed to initialize. Please try again later.',
    );
    expect(onShowToast).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  test('shows the retry error in the toast and closes the modal', async () => {
    const { result } = renderCreateHook();
    await createWithFailure(result);
    const error = { status: 400, data: { detail: 'The Institution is not active.' } };
    mockRetrySession.mockReturnValue(rejectWith(error));

    await act(() => result.current.handleRetry());

    expect(logError).toHaveBeenCalledWith(error);
    expect(onShowToast).toHaveBeenCalledWith(
      'Session creation could not be retried: The Institution is not active.',
    );
    expect(onClose).toHaveBeenCalled();
    expect(result.current.isRetryable).toBe(false);
  });

  test('shows the backend error string in the toast on a 400 and closes the modal', async () => {
    const error = {
      status: 400,
      data: { non_field_errors: ['This Institution already has a Run with that name for this Offering.'] },
    };
    mockAddSession.mockReturnValue(rejectWith(error));
    const { result } = renderCreateHook();

    await act(() => result.current.handleSubmit(formData));

    expect(logError).toHaveBeenCalledWith(error);
    expect(onShowToast).toHaveBeenCalledWith(
      'This Institution already has a Run with that name for this Offering.',
    );
    expect(onClose).toHaveBeenCalled();
    expect(result.current.isRetryable).toBe(false);
  });

  test('shows a generic message when the error has no readable body', async () => {
    mockAddSession.mockReturnValue(rejectWith({ status: 500, data: '<html>Server Error</html>' }));
    const { result } = renderCreateHook();

    await act(() => result.current.handleSubmit(formData));

    expect(onShowToast).toHaveBeenCalledWith('An unexpected error occurred while creating the session.');
    expect(onClose).toHaveBeenCalled();
  });

  test('handleClose leaves retry mode and closes the modal', async () => {
    const { result } = renderCreateHook();
    await createWithFailure(result);

    act(() => result.current.handleClose());

    expect(result.current.isRetryable).toBe(false);
    expect(onClose).toHaveBeenCalled();
  });

  test('handleRetry does nothing when there is no failed session', async () => {
    const { result } = renderCreateHook();

    await act(() => result.current.handleRetry());

    expect(mockRetrySession).not.toHaveBeenCalled();
  });
});

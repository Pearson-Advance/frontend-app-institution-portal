import { renderHook, act } from '@testing-library/react';
import { logError } from '@edx/frontend-platform/logging';

import * as sessionsApiModule from 'features/Sessions/data/sessionsApi';
import { useEditSession, getUpdateSessionErrorMessage } from 'features/Sessions/hooks';

jest.mock('@edx/frontend-platform/logging', () => ({
  logError: jest.fn(),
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

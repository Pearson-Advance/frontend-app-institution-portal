import { renderHook, act } from '@testing-library/react';
import { getConfig } from '@edx/frontend-platform';
import { getUserRoles } from 'react-paragon-topaz';

import { ProvidersWrapper } from 'test-utils';
import {
  useClassInsightsAccess,
  useInstitutionIdQueryParam,
  useToast,
} from 'hooks';
import { INSTITUTION_QUERY_ID, RequestStatus } from 'features/constants';

jest.mock('@edx/frontend-platform', () => ({
  ...jest.requireActual('@edx/frontend-platform'),
  getConfig: jest.fn(() => ({})),
}));

jest.mock('react-paragon-topaz', () => ({
  ...jest.requireActual('react-paragon-topaz'),
  getUserRoles: jest.fn(() => ['INSTITUTION_ADMIN']),
}));

describe('useInstitutionIdQueryParam', () => {
  test('Should return the URL unchanged if institutionId is not defined', () => {
    const preloadedState = {
      main: {
        selectedInstitution: null,
      },
    };

    const { result } = renderHook(
      () => useInstitutionIdQueryParam(),
      {
        wrapper: ({ children }) => (
          <ProvidersWrapper preloadedState={preloadedState}>
            {children}
          </ProvidersWrapper>
        ),
      },
    );

    expect(result.current('http://example.com')).toBe('http://example.com');
  });

  test('Should add the institutionId as a query param if institutionId is defined', () => {
    const institutionId = '12345';
    const preloadedState = {
      main: {
        selectedInstitution: { id: institutionId },
      },
    };

    const { result } = renderHook(
      () => useInstitutionIdQueryParam(),
      {
        wrapper: ({ children }) => (
          <ProvidersWrapper preloadedState={preloadedState}>
            {children}
          </ProvidersWrapper>
        ),
      },
    );

    expect(result.current('http://example.com')).toBe(`http://example.com?${INSTITUTION_QUERY_ID}=${institutionId}`);
  });

  test('Should append the institutionId as a query param if other query params exist', () => {
    const institutionId = '12345';
    const preloadedState = {
      main: {
        selectedInstitution: { id: institutionId },
      },
    };

    const { result } = renderHook(
      () => useInstitutionIdQueryParam(),
      {
        wrapper: ({ children }) => (
          <ProvidersWrapper preloadedState={preloadedState}>
            {children}
          </ProvidersWrapper>
        ),
      },
    );

    expect(result.current('http://example.com?foo=bar')).toBe(`http://example.com?foo=bar&${INSTITUTION_QUERY_ID}=${institutionId}`);
  });
});

describe('useToast', () => {
  test('Should initialize with default toast state', () => {
    const { result } = renderHook(() => useToast());

    expect(result.current.isVisible).toBe(false);
    expect(result.current.message).toBe('');
  });

  test('Should update toast state when showToast is called', () => {
    const { result } = renderHook(() => useToast());

    act(() => {
      result.current.showToast('Test message');
    });

    expect(result.current.isVisible).toBe(true);
    expect(result.current.message).toBe('Test message');
  });

  test('Should reset toast state when hideToast is called', () => {
    const { result } = renderHook(() => useToast());

    act(() => {
      result.current.showToast('Test message');
    });

    act(() => {
      result.current.hideToast();
    });

    expect(result.current.isVisible).toBe(false);
    expect(result.current.message).toBe('');
  });
});

describe('useClassInsightsAccess', () => {
  const renderAccess = (preloadedState) => renderHook(
    () => useClassInsightsAccess(),
    {
      wrapper: ({ children }) => (
        <ProvidersWrapper preloadedState={preloadedState}>
          {children}
        </ProvidersWrapper>
      ),
    },
  );

  beforeEach(() => {
    jest.clearAllMocks();
    getConfig.mockReturnValue({ PSS_ENABLE_CLASS_INSIGHTS: true });
    getUserRoles.mockReturnValue(['INSTITUTION_ADMIN']);
  });

  test('denies access when config flag is off and does not report loading', () => {
    getConfig.mockReturnValue({ PSS_ENABLE_CLASS_INSIGHTS: false });
    getUserRoles.mockReturnValue(['GLOBAL_STAFF']);

    const { result } = renderAccess({
      main: {
        selectedInstitution: { id: 1, hasClassInsights: true },
        analyticsStatus: { classInsightsEnabled: true, status: RequestStatus.INITIAL },
        institution: { data: [], status: RequestStatus.LOADING },
      },
    });

    expect(result.current).toEqual({ hasAccess: false, isLoading: false });
  });

  test('accepts string "true" config value and grants access for enabled institution', () => {
    getConfig.mockReturnValue({ PSS_ENABLE_CLASS_INSIGHTS: 'true' });

    const { result } = renderAccess({
      main: {
        selectedInstitution: { id: 1, hasClassInsights: true },
        analyticsStatus: { classInsightsEnabled: true, status: RequestStatus.SUCCESS },
        institution: { data: [], status: RequestStatus.SUCCESS },
      },
    });

    expect(result.current).toEqual({ hasAccess: true, isLoading: false });
  });

  test('denies access when backend Waffle flag is off even for global staff', () => {
    getUserRoles.mockReturnValue(['GLOBAL_STAFF']);

    const { result } = renderAccess({
      main: {
        selectedInstitution: { id: 1, hasClassInsights: true },
        analyticsStatus: { classInsightsEnabled: false, status: RequestStatus.SUCCESS },
        institution: { data: [], status: RequestStatus.SUCCESS },
      },
    });

    expect(result.current).toEqual({ hasAccess: false, isLoading: false });
  });

  test('denies global staff when institution toggle is false', () => {
    getUserRoles.mockReturnValue(['GLOBAL_STAFF']);

    const { result } = renderAccess({
      main: {
        selectedInstitution: { id: 1, hasClassInsights: false },
        analyticsStatus: { classInsightsEnabled: true, status: RequestStatus.SUCCESS },
        institution: { data: [], status: RequestStatus.SUCCESS },
      },
    });

    expect(result.current).toEqual({ hasAccess: false, isLoading: false });
  });

  test('denies non-staff admin when institution toggle is false', () => {
    const { result } = renderAccess({
      main: {
        selectedInstitution: { id: 1, hasClassInsights: false },
        analyticsStatus: { classInsightsEnabled: true, status: RequestStatus.SUCCESS },
        institution: { data: [], status: RequestStatus.SUCCESS },
      },
    });

    expect(result.current).toEqual({ hasAccess: false, isLoading: false });
  });

  test('reports loading while analytics status or institutions are unresolved', () => {
    const analyticsLoading = renderAccess({
      main: {
        selectedInstitution: { id: 1, hasClassInsights: true },
        analyticsStatus: { classInsightsEnabled: false, status: RequestStatus.LOADING },
        institution: { data: [], status: RequestStatus.SUCCESS },
      },
    });
    expect(analyticsLoading.result.current).toEqual({ hasAccess: false, isLoading: true });

    const institutionsLoading = renderAccess({
      main: {
        selectedInstitution: {},
        analyticsStatus: { classInsightsEnabled: true, status: RequestStatus.SUCCESS },
        institution: { data: [], status: RequestStatus.LOADING },
      },
    });
    expect(institutionsLoading.result.current).toEqual({ hasAccess: false, isLoading: true });
  });
});

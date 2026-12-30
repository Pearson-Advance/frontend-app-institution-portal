import { useSelector } from 'react-redux';
import { useState } from 'react';
import { getConfig } from '@edx/frontend-platform';

import { INSTITUTION_QUERY_ID, RequestStatus } from 'features/constants';

export const isConfigEnabled = (value) => value === true || value === 'true';

export const useInstitutionIdQueryParam = () => {
  const institutionId = useSelector((state) => state.main.selectedInstitution?.id);

  const addQueryParam = (url) => {
    if (!institutionId) {
      return url;
    }

    const separator = url.includes('?') ? '&' : '?';
    return `${url}${separator}${INSTITUTION_QUERY_ID}=${institutionId}`;
  };

  return addQueryParam;
};

/**
 * Controls visibility of the Programs feature (nav items + routes).
 *
 * Visible only when the `PSS_ENABLE_OFFERINGS` feature flag is on AND the backend
 * reports the selected institution with `has_offerings` enabled.
 *
 * @returns {boolean} Whether the Programs feature should be exposed.
 */
export const useProgramsAccess = () => {
  const selectedInstitution = useSelector((state) => state.main.selectedInstitution);
  const isFlagEnabled = Boolean(getConfig().PSS_ENABLE_OFFERINGS);

  return isFlagEnabled && Boolean(selectedInstitution?.hasOfferings);
};

/**
 * Controls visibility and route access for the embedded Class Insights dashboard.
 *
 * Requires the `PSS_ENABLE_CLASS_INSIGHTS` MFE config flag, the backend
 * `class_insights_enabled` Waffle flag, and the selected institution's
 * `hasClassInsights` flag (applies to both staff and institution admins).
 *
 * @returns {{ hasAccess: boolean, isLoading: boolean }} Access state and loading flag.
 */
export const useClassInsightsAccess = () => {
  const selectedInstitution = useSelector((state) => state.main?.selectedInstitution);
  const analyticsStatus = useSelector((state) => state.main?.analyticsStatus);
  const institutionStatus = useSelector((state) => state.main?.institution?.status);

  const isConfigOn = isConfigEnabled(getConfig().PSS_ENABLE_CLASS_INSIGHTS);
  const isWaffleOn = Boolean(analyticsStatus?.classInsightsEnabled);
  const isInstitutionEnabled = Boolean(selectedInstitution?.hasClassInsights);

  const isAnalyticsLoading = analyticsStatus?.status === RequestStatus.INITIAL
    || analyticsStatus?.status === RequestStatus.LOADING;
  const isInstitutionLoading = institutionStatus === RequestStatus.LOADING;

  const isLoading = isConfigOn && (isAnalyticsLoading || isInstitutionLoading);

  return {
    hasAccess: isConfigOn && isWaffleOn && isInstitutionEnabled,
    isLoading,
  };
};

/**
 * Custom hook to manage toast notifications
 * @returns {Object} Toast state and methods
 */
export const useToast = () => {
  const [toast, setToast] = useState({
    isVisible: false,
    message: '',
  });

  const showToast = (message) => {
    setToast({
      isVisible: true,
      message,
    });
  };

  const hideToast = () => {
    setToast({
      isVisible: false,
      message: '',
    });
  };

  return {
    isVisible: toast.isVisible,
    message: toast.message,
    showToast,
    hideToast,
  };
};

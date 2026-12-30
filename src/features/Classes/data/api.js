import { getAuthenticatedHttpClient } from '@edx/frontend-platform/auth';
import { getConfig } from '@edx/frontend-platform';

function getCourseOperationsApiV2BaseUrl() {
  const {
    COURSE_OPERATIONS_API_V2_BASE_URL,
    LMS_BASE_URL,
  } = getConfig();

  if (COURSE_OPERATIONS_API_V2_BASE_URL) {
    return COURSE_OPERATIONS_API_V2_BASE_URL.replace(/\/$/, '');
  }

  return `${LMS_BASE_URL.replace(/\/$/, '')}/pearson_course_operation/api/v2`;
}

function handleSkillableDashboard(courseId) {
  const SKILLABLE_API_URL = `${getConfig().LMS_BASE_URL}/skillable_plugin/course-tab/api/v1`;

  return getAuthenticatedHttpClient().post(
    `${SKILLABLE_API_URL}/instructor-dashboard-launch/`,
    { class_id: courseId },
  );
}

function handleXtremeLabsDashboard(courseId) {
  const XTREME_LABS_API_URL = `${getConfig().LMS_BASE_URL}/xtreme_labs_plugin/course-tab/api/v1`;

  return getAuthenticatedHttpClient().post(
    `${XTREME_LABS_API_URL}/instructor-dashboard-launch/`,
    { class_id: courseId },
  );
}

/**
 * Fetch class-detail analytics widgets.
 *
 * @param {Object} params - Request params.
 * @param {number|string} params.institutionId - Selected institution id.
 * @param {string} params.classId - Current class/course key.
 * @returns {Promise} Authenticated HTTP response.
 */
function getClassAnalyticsWidgets({ institutionId, classId }) {
  return getAuthenticatedHttpClient().get(
    `${getCourseOperationsApiV2BaseUrl()}/classes/analytics-widgets/`,
    {
      params: {
        institution_id: institutionId,
        class_id: classId,
      },
    },
  );
}

/**
 * Fetch whether Superset analytics is enabled for the current user.
 *
 * The response is intentionally feature-specific so the frontend does not
 * need to inspect arbitrary Waffle flags.
 *
 * @returns {Promise} Authenticated HTTP response containing
 *   `{ enabled, class_insights_enabled }`.
 */
function getSupersetAnalyticsStatus() {
  return getAuthenticatedHttpClient().get(
    `${getCourseOperationsApiV2BaseUrl()}/classes/analytics-status/`,
  );
}

/**
 * Fetch a Superset embedded-dashboard guest token for a class.
 *
 * @param {number|string} classPk - Numeric InstitutionCCX primary key.
 * @param {string} [dashboard='class_insights'] - Allowlisted logical dashboard key.
 * @returns {Promise} Authenticated HTTP response containing `{ guestToken }`.
 */
function getClassDashboardToken(classPk, dashboard = 'class_insights') {
  return getAuthenticatedHttpClient().post(
    `${getCourseOperationsApiV2BaseUrl()}/classes/${classPk}/dashboard-token/`,
    { dashboard },
  );
}

/**
 * Download the Gradebook of a class as a CSV file.
 *
 * @param {string} classId - CCX course id of the class.
 * @returns {Promise} Authenticated HTTP response with the CSV file as a blob.
 */
function getGradebookCsv(classId) {
  return getAuthenticatedHttpClient().get(
    `${getConfig().LMS_BASE_URL}/courses/${classId}/ccx_grades.csv`,
    { responseType: 'blob' },
  );
}

export {
  getClassAnalyticsWidgets,
  getClassDashboardToken,
  getSupersetAnalyticsStatus,
  getGradebookCsv,
  handleSkillableDashboard,
  handleXtremeLabsDashboard,
};

import { getAuthenticatedHttpClient } from '@edx/frontend-platform/auth';
import { getConfig } from '@edx/frontend-platform';
import { MAX_TABLE_RECORDS } from 'features/constants';

function getAllSessions(institutionId, page = 1, params = {}) {
  const apiV2BaseUrl = getConfig().COURSE_OPERATIONS_API_V2_BASE_URL;

  return getAuthenticatedHttpClient().get(
    `${apiV2BaseUrl}/offering-runs/`,
    {
      params: {
        institution_id: institutionId,
        page,
        limit: true,
        page_size: MAX_TABLE_RECORDS,
        ...params,
      },
    },
  );
}

function getSessionsByOffering(institutionId, offeringId, page = 1, params = {}) {
  const apiV2BaseUrl = getConfig().COURSE_OPERATIONS_API_V2_BASE_URL;

  return getAuthenticatedHttpClient().get(
    `${apiV2BaseUrl}/offering-runs/`,
    {
      params: {
        institution_id: institutionId,
        offering_id: offeringId,
        page,
        limit: true,
        page_size: MAX_TABLE_RECORDS,
        ...params,
      },
    },
  );
}

function getSessionDetail(institutionId, sessionId, params = {}) {
  const apiV2BaseUrl = getConfig().COURSE_OPERATIONS_API_V2_BASE_URL;

  return getAuthenticatedHttpClient().get(
    `${apiV2BaseUrl}/offering-runs/${sessionId}/`,
    {
      params: {
        institution_id: institutionId,
        ...params,
      },
    },
  );
}

/**
 * Lists the classes of a session (offering run), ordered by their course sequence.
 */
function getSessionClasses(institutionId, sessionId, params = {}) {
  const apiV2BaseUrl = getConfig().COURSE_OPERATIONS_API_V2_BASE_URL;

  return getAuthenticatedHttpClient().get(
    `${apiV2BaseUrl}/classes/`,
    {
      params: {
        institution_id: institutionId,
        offering_run_id: sessionId,
        limit: false,
        ...params,
      },
    },
  );
}

/**
 * Creates a new session (offering run).
 */
function handleNewSession(data) {
  const apiV2BaseUrl = getConfig().COURSE_OPERATIONS_API_V2_BASE_URL;

  return getAuthenticatedHttpClient().post(
    `${apiV2BaseUrl}/offering-runs/`,
    data,
  );
}

/**
 * Updates a single session (offering run): `name`, `start_date` and `hidden`.
 * The backend propagates the changes to the session's classes.
 */
function handleUpdateSession(sessionId, data) {
  const apiV2BaseUrl = getConfig().COURSE_OPERATIONS_API_V2_BASE_URL;

  return getAuthenticatedHttpClient().patch(
    `${apiV2BaseUrl}/offering-runs/${encodeURIComponent(sessionId)}/`,
    data,
  );
}

/**
 * Soft-deletes a session (offering run): unenrolls learners, releases their seats
 * and deletes its classes. Responds 409 if a learner has a launched lab.
 */
function handleDeleteSession(sessionId) {
  const apiV2BaseUrl = getConfig().COURSE_OPERATIONS_API_V2_BASE_URL;

  return getAuthenticatedHttpClient().delete(
    `${apiV2BaseUrl}/offering-runs/${encodeURIComponent(sessionId)}/`,
  );
}

/**
 * Retries the creation of a session (offering run) whose status is `creation_failed`.
 * The backend only creates the classes (CCX) that are still pending.
 * Responds 400 if the session is already active or its institution/license is no
 * longer valid, and 404 if the user does not administer the session's institution.
 */
function retrySessionCreation(sessionId) {
  const apiV2BaseUrl = getConfig().COURSE_OPERATIONS_API_V2_BASE_URL;

  return getAuthenticatedHttpClient().post(
    `${apiV2BaseUrl}/offering-runs/${encodeURIComponent(sessionId)}/retry/`,
  );
}

/**
 * Enrolls learner(s) into a session (cascades across constituent classes).
 */
function enrollStudentToSession(offeringRunId, data) {
  const apiV2BaseUrl = getConfig().COURSE_OPERATIONS_API_V2_BASE_URL;

  return getAuthenticatedHttpClient().post(
    `${apiV2BaseUrl}/offering-runs/${encodeURIComponent(offeringRunId)}/enrollments/bulk/`,
    data,
  );
}

export {
  getSessionsByOffering,
  handleNewSession,
  handleUpdateSession,
  handleDeleteSession,
  retrySessionCreation,
  enrollStudentToSession,
  getSessionDetail,
  getSessionClasses,
  getAllSessions,
};

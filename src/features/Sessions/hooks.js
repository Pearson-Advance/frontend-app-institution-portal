import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { logError } from '@edx/frontend-platform/logging';

import { formatUTCDate, buildFilterParams } from 'helpers';
import { useInstitutionIdQueryParam } from 'hooks';

import {
  useAddSessionMutation,
  useUpdateSessionMutation,
  useRetrySessionMutation,
} from 'features/Sessions/data/sessionsApi';
import {
  extractApiErrorMessage,
  isSessionCreationFailed,
  SESSION_CREATION_FAILED_MESSAGE,
} from 'features/Sessions/data/utils';

const UPDATE_ERROR_MESSAGE = 'Session could not be updated';

export const getUpdateSessionErrorMessage = (error) => {
  const reason = extractApiErrorMessage(error, '', { includeFieldNames: false });
  return reason ? `${UPDATE_ERROR_MESSAGE}: ${reason}` : `${UPDATE_ERROR_MESSAGE}.`;
};

/**
 * Submit handler for AddSessionModal in edit mode. Updates the session's name and
 * start date and reports the result through `onShowToast`. Calls `onClose` only on
 * success; on error the modal stays open so the user can fix the input.
 */
export const useEditSession = ({ sessionId, onShowToast = () => {}, onClose = () => {} }) => {
  const [updateSession, { isLoading }] = useUpdateSessionMutation();

  const handleSubmit = async (formData) => {
    const data = buildFilterParams({
      name: formData.sessionName.trim(),
      start_date: formatUTCDate(formData.startDate, "yyyy-MM-dd'T'00:00:00'Z'"),
    });

    try {
      await updateSession({ sessionId, data }).unwrap();
      onShowToast('Session updated successfully.');
      onClose();
    } catch (error) {
      // Keep the modal open so the user can fix the input (e.g. a duplicated name).
      logError(error);
      onShowToast(getUpdateSessionErrorMessage(error));
    }
  };

  return { handleSubmit, isLoading };
};

const RETRY_ERROR_MESSAGE = 'Session creation could not be retried';
const CREATE_ERROR_MESSAGE = 'An unexpected error occurred while creating the session.';
export const SESSION_CREATED_MESSAGE = 'Session created successfully.';
export const SESSION_RETRY_FAILED_MESSAGE = 'Some course classes still failed to initialize. Please try again later.';

/**
 * Error shown when POST offering-runs/ responds with an error (e.g. 400). The backend
 * message is shown as is, e.g. a duplicated name from `non_field_errors`.
 */
export const getCreateSessionErrorMessage = (error) => extractApiErrorMessage(error, CREATE_ERROR_MESSAGE);

export const getRetrySessionErrorMessage = (error) => {
  const reason = extractApiErrorMessage(error, '', { includeFieldNames: false });
  return reason ? `${RETRY_ERROR_MESSAGE}: ${reason}` : `${RETRY_ERROR_MESSAGE}.`;
};

/**
 * Retries the creation of a session whose status is `creation_failed`. Only the
 * pending classes are created by the backend. The result is reported through `onShowToast`.
 */
export const useRetrySession = ({ sessionId, onShowToast = () => {} }) => {
  const [retrySession, { isLoading }] = useRetrySessionMutation();

  const handleRetry = async () => {
    try {
      const result = await retrySession(sessionId).unwrap();

      if (isSessionCreationFailed(result)) {
        onShowToast(SESSION_RETRY_FAILED_MESSAGE);
      } else {
        onShowToast(SESSION_CREATED_MESSAGE);
      }
    } catch (error) {
      logError(error);
      onShowToast(getRetrySessionErrorMessage(error));
    }
  };

  return { handleRetry, isLoading };
};

/**
 * Submit and retry handlers for AddSessionModal in creation mode.
 *
 * Both POST offering-runs/ (201) and POST offering-runs/{id}/retry/ (200) can return a
 * session whose `status` is `creation_failed`; a 2xx code does not mean it worked, so
 * only `status` is checked (never whether classes have a `ccx_id`):
 * - `creation_failed`: the modal stays open in retry mode (`isRetryable`) and shows
 *   `retryMessage` inside the modal (no toast, since the modal covers it).
 * - `active`: success toast, the modal closes and the user is redirected to the new
 *   session's detail page (keeping the program as the back link).
 * Request errors (400, 403, 500, ...) show the backend message in the toast and close the modal.
 */
export const useCreateSession = ({
  offeringId,
  institutionId,
  onShowToast = () => {},
  onClose = () => {},
}) => {
  const [addSession, { isLoading }] = useAddSessionMutation();
  const [retrySession, { isLoading: isRetrying }] = useRetrySessionMutation();
  const [failedSession, setFailedSession] = useState(null);
  const navigate = useNavigate();
  const addQueryParam = useInstitutionIdQueryParam();

  const handleClose = () => {
    setFailedSession(null);
    onClose();
  };

  const handleSessionResult = (session, failedMessage) => {
    if (isSessionCreationFailed(session)) {
      setFailedSession({ id: session.id, message: failedMessage });
      return;
    }

    onShowToast(SESSION_CREATED_MESSAGE);
    handleClose();
    navigate(addQueryParam(
      `/sessions/${encodeURIComponent(session.id)}?programId=${encodeURIComponent(offeringId)}`,
    ));
  };

  const handleRequestError = (error, message) => {
    logError(error);
    onShowToast(message);
    handleClose();
  };

  const handleSubmit = async (formData) => {
    const body = buildFilterParams({
      offering_id: Number(offeringId),
      institution_id: institutionId,
      license_id: Number(formData.licenseId),
      name: formData.sessionName.trim(),
      start_date: formatUTCDate(formData.startDate, "yyyy-MM-dd'T'00:00:00'Z'"),
    });

    try {
      const session = await addSession(body).unwrap();
      handleSessionResult(session, SESSION_CREATION_FAILED_MESSAGE);
    } catch (error) {
      handleRequestError(error, getCreateSessionErrorMessage(error));
    }
  };

  const handleRetry = async () => {
    if (!failedSession) { return; }

    try {
      const session = await retrySession(failedSession.id).unwrap();
      handleSessionResult(session, SESSION_RETRY_FAILED_MESSAGE);
    } catch (error) {
      handleRequestError(error, getRetrySessionErrorMessage(error));
    }
  };

  return {
    handleSubmit,
    handleRetry,
    handleClose,
    isLoading,
    isRetrying,
    isRetryable: failedSession !== null,
    retryMessage: failedSession?.message ?? '',
  };
};

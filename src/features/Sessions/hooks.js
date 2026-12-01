import { logError } from '@edx/frontend-platform/logging';

import { formatUTCDate, buildFilterParams } from 'helpers';

import { useUpdateSessionMutation } from 'features/Sessions/data/sessionsApi';
import { extractApiErrorMessage } from 'features/Sessions/data/utils';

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

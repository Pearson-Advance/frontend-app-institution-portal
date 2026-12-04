/**
 * Statuses of a session (offering run) returned by the backend.
 * `creation_failed` means at least one of its classes (CCX) could not be created;
 * the session can then be retried through `POST offering-runs/{id}/retry/`.
 */
export const SESSION_STATUS = {
  ACTIVE: 'active',
  CREATION_FAILED: 'creation_failed',
};

export const isSessionCreationFailed = (session) => (
  session?.status === SESSION_STATUS.CREATION_FAILED
);

export const SESSION_CREATION_FAILED_MESSAGE = 'Session created with issues. Some course classes failed to initialize. Please retry.';

export const ENROLLMENT_STATUS = {
  COMPLETED: 'completed',
  FAILED: 'failed',
  REJECTED: 'rejected',
};

/**
 * Single classification rule for enrollment results, shared by the submit
 * handler (toast / retry) and the feedback block.
 * Only `completed` counts as a success; any other status (failed, rejected,
 * or anything unknown such as pending/skipped) is treated as not enrolled,
 * so it is shown as an error and kept in the textarea for a retry.
 */
export const SUCCESSFUL_ENROLLMENT_STATUSES = [ENROLLMENT_STATUS.COMPLETED];

export const isEnrollmentSuccessful = (status) => (
  SUCCESSFUL_ENROLLMENT_STATUSES.includes(status)
);

export const DEFAULT_ENROLLMENT_ERROR = 'An error occurred while attempting to enroll the student.';

/**
 * Splits free text by newlines and commas, trims each entry and drops empties.
 * @param {string} text
 * @returns {string[]}
 */
export const parseIdentifiers = (text = '') => text
  .split(/[\n,]+/)
  .map((item) => item.trim())
  .filter(Boolean);

/**
 * Merges enrollment results across attempts by identifier.
 * Order of first appearance is preserved; the most recent result wins on conflict.
 * @param {Array<{identifier: string}>} previous
 * @param {Array<{identifier: string}>} latest
 */
export const mergeEnrollmentResults = (previous = [], latest = []) => {
  const merged = new Map(previous.map((item) => [item.identifier, item]));
  latest.forEach((item) => merged.set(item.identifier, item));
  return Array.from(merged.values());
};

/**
 * Groups results into successfully enrolled identifiers and error groups
 * (identifiers sharing the same error message).
 */
export const groupEnrollmentResults = (results = []) => {
  const completed = [];
  const errorsMap = new Map();

  results.forEach((item) => {
    if (isEnrollmentSuccessful(item.status)) {
      completed.push(item.identifier);
      return;
    }

    const errorReason = item.error || `Enrollment ${item.status}.`;
    const currentList = errorsMap.get(errorReason) || [];
    currentList.push(item.identifier);
    errorsMap.set(errorReason, currentList);
  });

  const errorGroups = Array.from(errorsMap.entries()).map(([error, identifiers]) => ({
    error,
    identifiers,
  }));

  return { completed, errorGroups };
};

/**
 * Builds a human readable message from an RTK Query mutation error.
 */
const MAX_ERROR_MESSAGE_LENGTH = 300;
const HTML_PATTERN = /<\s*(!doctype|html|head|body|[a-z][a-z0-9-]*[^>]*)>/i;

/**
 * A backend message is only shown to the user when it is short, readable text.
 * HTML pages (e.g. 404/500 error pages from Django or a proxy) are discarded.
 */
const isReadableMessage = (value) => (
  typeof value === 'string'
  && value.trim() !== ''
  && value.length <= MAX_ERROR_MESSAGE_LENGTH
  && !HTML_PATTERN.test(value)
);

export const extractApiErrorMessage = (
  error,
  fallbackMessage = DEFAULT_ENROLLMENT_ERROR,
  { includeFieldNames = true } = {},
) => {
  const errorData = error?.data;

  if (typeof errorData === 'string') {
    // Non-JSON responses (HTML error pages, proxy errors) mean the service itself failed.
    return isReadableMessage(errorData) ? errorData : fallbackMessage;
  }

  if (errorData && typeof errorData === 'object') {
    if (isReadableMessage(errorData.detail)) { return errorData.detail; }
    if (isReadableMessage(errorData.message)) { return errorData.message; }
    if (Array.isArray(errorData.non_field_errors)) {
      const nonFieldErrors = errorData.non_field_errors.join(' ');
      if (isReadableMessage(nonFieldErrors)) { return nonFieldErrors; }
    }

    const fieldErrors = Object.entries(errorData)
      .map(([field, msgs]) => {
        const text = Array.isArray(msgs) ? msgs.join(', ') : msgs;
        return includeFieldNames ? `${field}: ${text}` : text;
      })
      .join('\n');

    if (isReadableMessage(fieldErrors)) { return fieldErrors; }
  }

  return isReadableMessage(error?.message) ? error.message : fallbackMessage;
};

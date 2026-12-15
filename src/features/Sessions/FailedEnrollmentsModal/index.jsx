import React, { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import {
  Spinner,
  ModalDialog,
  ModalCloseButton,
} from '@openedx/paragon';
import { Button } from 'react-paragon-topaz';
import { logError } from '@edx/frontend-platform/logging';

import {
  useGetFailedRunEnrollmentsQuery,
  useRetryRunEnrollmentMutation,
} from 'features/Sessions/data/sessionsApi';
import {
  ENROLLMENT_STATUS,
  ENROLLMENT_RETRY_FAILED_MESSAGE,
  extractApiErrorMessage,
} from 'features/Sessions/data/utils';

/**
 * Error shown for a run enrollment after a retry, or null when it completed.
 * `outcome` is a `Promise.allSettled` entry of `POST offering-run-enrollments/{id}/retry/`.
 */
const getRetryError = (outcome) => {
  if (outcome.status === 'fulfilled') {
    return outcome.value?.fanoutStatus === ENROLLMENT_STATUS.COMPLETED
      ? null
      : ENROLLMENT_RETRY_FAILED_MESSAGE;
  }
  return extractApiErrorMessage(outcome.reason);
};

const learnerLabel = ({ username, email, userId }) => email || username || `User ${userId}`;

/**
 * Lists the enrollments of a session whose fanout failed (still active), fetched from
 * `GET offering-run-enrollments/?offering_run_id=&fanout_status=failed&is_active=true`,
 * and retries them one by one (there is no bulk retry). Rows that complete drop out of
 * the list when it is refetched.
 */
const FailedEnrollmentsModal = ({
  isOpen,
  onClose,
  sessionId,
  sessionName,
  onShowToast,
}) => {
  const [errorsById, setErrorsById] = useState({});
  const [retryingIds, setRetryingIds] = useState([]);

  const {
    data: { results: enrollments } = { results: [] },
    isFetching,
    isError,
  } = useGetFailedRunEnrollmentsQuery(
    { offeringRunId: sessionId },
    { skip: !isOpen || !sessionId },
  );
  const [retryRunEnrollment] = useRetryRunEnrollmentMutation();

  const isRetrying = retryingIds.length > 0;

  useEffect(() => {
    if (!isOpen) {
      setErrorsById({});
      setRetryingIds([]);
    }
  }, [isOpen]);

  const retry = async (rows) => {
    const ids = rows.map((row) => row.id);
    setRetryingIds(ids);

    const outcomes = await Promise.allSettled(
      ids.map((id) => retryRunEnrollment(id).unwrap()),
    );
    setRetryingIds([]);

    const errors = {};
    outcomes.forEach((outcome, index) => {
      if (outcome.status === 'rejected') { logError(outcome.reason); }
      errors[ids[index]] = getRetryError(outcome);
    });
    setErrorsById((previous) => ({ ...previous, ...errors }));

    const failedRows = rows.filter((row) => errors[row.id]);
    const completedCount = rows.length - failedRows.length;

    if (failedRows.length === 0) {
      onShowToast(`Enrollment completed for ${rows.map(learnerLabel).join(', ')}.`);
      if (rows.length === enrollments.length) { onClose(); }
      return;
    }

    onShowToast(
      `${completedCount} enrollment(s) completed, ${failedRows.length} could not be completed: `
      + `${failedRows.map(learnerLabel).join(', ')}.`,
    );
  };

  const renderBody = () => {
    if (isFetching && enrollments.length === 0) {
      return (
        <div className="d-flex justify-content-center my-4">
          <Spinner animation="border" screenReaderText="loading" data-testid="failed-enrollments-loading" />
        </div>
      );
    }

    if (isError) {
      return <p className="text-danger" data-testid="failed-enrollments-error">The incomplete enrollments could not be loaded.</p>;
    }

    if (enrollments.length === 0) {
      return <p data-testid="failed-enrollments-empty">There are no incomplete enrollments in this session.</p>;
    }

    return (
      <>
        <p className="small">
          These learners were enrolled in only some of the session classes. Retrying enrolls
          them in the missing classes; the classes they already have are not repeated.
        </p>
        <table className="table table-sm small" data-testid="failed-enrollments-table">
          <thead>
            <tr>
              <th>Username</th>
              <th>Email</th>
              <th>Error</th>
              <th aria-label="actions" />
            </tr>
          </thead>
          <tbody>
            {enrollments.map((row) => (
              <tr key={row.id} data-testid={`failed-enrollment-${row.id}`}>
                <td>{row.username || '-'}</td>
                <td>{row.email || '-'}</td>
                <td className="text-danger">
                  {errorsById[row.id] || 'The enrollment stopped before finishing all classes.'}
                </td>
                <td className="text-right">
                  <Button
                    variant="outline-primary"
                    size="sm"
                    onClick={() => retry([row])}
                    disabled={isRetrying}
                  >
                    {retryingIds.includes(row.id) ? 'Retrying...' : 'Retry'}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </>
    );
  };

  return (
    <ModalDialog
      title="Incomplete enrollments"
      isOpen={isOpen}
      onClose={onClose}
      isOverflowVisible={false}
      size="lg"
      hasCloseButton
    >
      <ModalDialog.Header>
        <ModalDialog.Title>Incomplete enrollments</ModalDialog.Title>
      </ModalDialog.Header>

      <ModalDialog.Body>
        <p className="text-uppercase font-weight-bold sub-title">
          Session: {sessionName}
        </p>
        {renderBody()}
      </ModalDialog.Body>

      <ModalDialog.Footer>
        <ModalCloseButton className="btntpz btn-text btn-tertiary mr-2" onClick={onClose} disabled={isRetrying}>
          Close
        </ModalCloseButton>
        {enrollments.length > 0 && (
          <Button onClick={() => retry(enrollments)} disabled={isRetrying || isFetching}>
            {isRetrying && (
              <Spinner animation="border" size="sm" className="mr-2" screenReaderText="loading" />
            )}
            Retry all ({enrollments.length})
          </Button>
        )}
      </ModalDialog.Footer>
    </ModalDialog>
  );
};

FailedEnrollmentsModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  sessionId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  sessionName: PropTypes.string,
  onShowToast: PropTypes.func,
};

FailedEnrollmentsModal.defaultProps = {
  sessionName: '',
  onShowToast: () => {},
};

export default FailedEnrollmentsModal;

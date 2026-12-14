import React, { useState, useEffect, useMemo } from 'react';
import PropTypes from 'prop-types';
import {
  Form,
  Toast,
  Spinner,
  FormGroup,
  ModalDialog,
  ModalCloseButton,
} from '@openedx/paragon';
import { Button } from 'react-paragon-topaz';
import { logError } from '@edx/frontend-platform/logging';

import {
  useEnrollStudentInSessionMutation,
  useRetryRunEnrollmentMutation,
} from 'features/Sessions/data/sessionsApi';
import {
  parseIdentifiers,
  isEnrollmentRetryable,
  mergeEnrollmentResults,
  groupEnrollmentResults,
  extractApiErrorMessage,
  applyEnrollmentRetryOutcome,
  buildEnrollmentSummary,
} from 'features/Sessions/data/utils';

import 'features/Classes/EnrollStudent/index.scss';

const EnrollStudentModal = ({
  isOpen,
  onClose,
  sessionId,
  sessionName,
}) => {
  const [identifiersText, setIdentifiersText] = useState('');
  const [enrollmentResults, setEnrollmentResults] = useState([]);
  const [isRetrying, setIsRetrying] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  const [enrollStudentInSession, { isLoading: isEnrolling }] = useEnrollStudentInSessionMutation();
  const [retryRunEnrollment] = useRetryRunEnrollmentMutation();

  const isLoading = isEnrolling || isRetrying;

  useEffect(() => {
    if (!isOpen) {
      setIdentifiersText('');
      setEnrollmentResults([]);
    }
  }, [isOpen]);

  const groupedFeedback = useMemo(
    () => groupEnrollmentResults(enrollmentResults),
    [enrollmentResults],
  );

  const retryableResults = useMemo(
    () => enrollmentResults.filter(isEnrollmentRetryable),
    [enrollmentResults],
  );

  const showToastMessage = (message) => {
    setToastMessage(message);
    setShowToast(true);
  };

  /**
   * The modal only stays open while some row is `failed` (retryable). Otherwise it closes
   * and reports the outcome in a toast: the enrolled learners and, if any, the errors
   * (e.g. `rejected` rows). Returns true when the modal was closed.
   */
  const closeIfNothingToRetry = (results) => {
    if (results.some(isEnrollmentRetryable)) { return false; }

    setEnrollmentResults([]);
    setIdentifiersText('');
    showToastMessage(buildEnrollmentSummary(results));
    onClose();
    return true;
  };

  const handleEnrollStudent = async (e) => {
    e.preventDefault();

    const identifiers = parseIdentifiers(identifiersText);

    if (identifiers.length === 0) { return; }

    try {
      const response = await enrollStudentInSession({
        offeringRunId: sessionId,
        data: { identifiers: identifiers.join(', ') },
      }).unwrap();

      const results = response?.results || [];
      const merged = mergeEnrollmentResults(enrollmentResults, results);

      if (closeIfNothingToRetry(merged)) { return; }

      setEnrollmentResults(merged);
      setIdentifiersText('');
    } catch (error) {
      // e.g. 400 when the session is not active: nothing was processed.
      logError(error);
      showToastMessage(extractApiErrorMessage(error));
      onClose();
    }
  };

  const handleRetryFailed = async (e) => {
    e?.preventDefault();
    if (retryableResults.length === 0) { return; }

    setIsRetrying(true);
    // There is no bulk retry: one request per failed row.
    const outcomes = await Promise.allSettled(
      retryableResults.map((item) => retryRunEnrollment(item.run_enrollment.id).unwrap()),
    );
    setIsRetrying(false);

    outcomes
      .filter((outcome) => outcome.status === 'rejected')
      .forEach((outcome) => logError(outcome.reason));

    const updatedRows = retryableResults.map(
      (item, index) => applyEnrollmentRetryOutcome(item, outcomes[index]),
    );
    const merged = mergeEnrollmentResults(enrollmentResults, updatedRows);

    if (!closeIfNothingToRetry(merged)) {
      setEnrollmentResults(merged);
    }
  };

  // While some row failed partway the modal is in retry mode: the textarea shows (read-only)
  // exactly the learners that will be retried and the only action is Retry.
  const isRetryMode = retryableResults.length > 0;
  const textareaValue = isRetryMode
    ? retryableResults.map((item) => item.identifier).join(', ')
    : identifiersText;

  return (
    <>
      <Toast
        onClose={() => setShowToast(false)}
        show={showToast}
        className="toast-message"
        data-testid="toast-message"
      >
        {toastMessage}
      </Toast>

      <ModalDialog
        title="Invite student to enroll"
        isOpen={isOpen}
        onClose={onClose}
        isOverflowVisible={false}
        hasCloseButton
      >
        <ModalDialog.Header>
          <ModalDialog.Title>Invite student to enroll</ModalDialog.Title>
        </ModalDialog.Header>

        <ModalDialog.Body className="body-container h-100">
          <p className="text-uppercase font-weight-bold sub-title">
            Session: {sessionName}
          </p>

          <Form onSubmit={isRetryMode ? handleRetryFailed : handleEnrollStudent}>
            <FormGroup controlId="studentInfo" className="mb-3">
              <Form.Control
                as="textarea"
                placeholder="Enter email or username of the student to enroll"
                floatingLabel="Email or username"
                className="mt-4 mb-2 mr-0 student-email"
                name="studentEmail"
                value={textareaValue}
                onChange={(e) => setIdentifiersText(e.target.value)}
                required
                autoResize
                readOnly={isRetryMode}
                disabled={isLoading}
              />

              {enrollmentResults.length > 0 && (
                <div
                  className="mt-2 small"
                  style={{ maxHeight: '150px', overflowY: 'auto' }}
                  data-testid="enrollment-results-feedback"
                >
                  {groupedFeedback.completed.length > 0 && (
                    <div className="mb-2 text-success">
                      <strong>
                        Successfully enrolled ({groupedFeedback.completed.length}):
                      </strong>{' '}
                      {groupedFeedback.completed.join(', ')}
                    </div>
                  )}

                  {groupedFeedback.errorGroups.map(({ error, identifiers }) => (
                    <div key={error} className="mb-2 text-danger">
                      <strong>
                        {error} ({identifiers.length}):
                      </strong>{' '}
                      {identifiers.join(', ')}
                    </div>
                  ))}
                </div>
              )}

              {retryableResults.length > 0 && (
                <p className="mt-2 mb-0 small text-black" data-testid="retry-warning">
                  {retryableResults.length} enrollment(s) failed partway. Retry them now, or
                  later from the session actions if you close this window.
                </p>
              )}
            </FormGroup>

            <div className="d-flex justify-content-end mt-3">
              <ModalCloseButton
                className="btntpz btn-text btn-tertiary mr-2"
                onClick={onClose}
                disabled={isLoading}
              >
                Cancel
              </ModalCloseButton>
              <Button type="submit" disabled={isLoading}>
                {isLoading && (
                  <Spinner
                    animation="border"
                    size="sm"
                    className="mr-2"
                    screenReaderText="loading"
                    data-testid="enroll-submit-spinner"
                  />
                )}
                {isRetryMode ? `Retry (${retryableResults.length})` : 'Send invite'}
              </Button>
            </div>
          </Form>
        </ModalDialog.Body>
      </ModalDialog>
    </>
  );
};

EnrollStudentModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  sessionId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  sessionName: PropTypes.string,
};

EnrollStudentModal.defaultProps = {
  sessionName: '',
};

export default EnrollStudentModal;

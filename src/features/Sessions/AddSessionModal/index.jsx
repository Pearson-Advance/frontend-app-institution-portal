import React, { useState, useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import {
  Alert,
  ModalDialog,
  ModalCloseButton,
  Form,
  Row,
  Col,
  Toast,
} from '@openedx/paragon';
import { Button } from 'react-paragon-topaz';

import { SESSION_CREATION_FAILED_MESSAGE } from 'features/Sessions/data/utils';

export const NO_COVERING_LICENSE_MESSAGE = 'No active license covers this Program. Contact Pearson.';

const initialFormData = {
  sessionName: '',
  startDate: '',
};

const AddSessionModal = ({
  isOpen,
  onClose,
  onSubmit,
  isLoading,
  sessionData,
  isEditing,
  showToast,
  setShowToast,
  toastMessage,
  license,
  isLoadingLicense,
  isErrorLicense,
  isRetryable,
  onRetry,
  isRetrying,
  retryMessage,
}) => {
  const [formData, setFormData] = useState(initialFormData);
  const [validated, setValidated] = useState(false);
  const prevIsOpenRef = useRef(false);

  const modalTitle = isEditing ? 'Edit session' : 'Add session';

  // The session already exists and only its pending classes can be retried,
  // so the form is locked while it is in retry mode.
  const isRetryMode = !isEditing && isRetryable;
  const isBusy = isLoading || isRetrying;
  // A new session always runs under the license that covers the Program (sent by the offerings API).
  const isMissingLicense = !isEditing && !license?.licenseId;

  const getSubmitButtonText = () => {
    if (isLoading) { return 'Saving...'; }
    if (isEditing) { return 'Save changes'; }
    return 'Add session';
  };

  useEffect(() => {
    const justOpened = isOpen && !prevIsOpenRef.current;
    prevIsOpenRef.current = isOpen;

    if (!justOpened) { return; }

    setValidated(false);

    if (isEditing && sessionData) {
      setFormData({
        sessionName: sessionData.sessionName || '',
        startDate: sessionData.startDate ? sessionData.startDate.split('T')[0] : '',
      });
    } else {
      setFormData(initialFormData);
    }
  }, [isOpen, isEditing, sessionData]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleClose = () => {
    setFormData(initialFormData);
    setValidated(false);
    onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (isRetryMode) {
      await onRetry();
      return;
    }

    const form = e.currentTarget;

    if (form.checkValidity() === false || isMissingLicense) {
      e.stopPropagation();
      setValidated(true);
      return;
    }

    await onSubmit({
      ...formData,
      licenseId: isEditing ? undefined : license?.licenseId,
    });
  };

  return (
    <>
      <ModalDialog
        title={modalTitle}
        isOpen={isOpen}
        onClose={handleClose}
        size="md"
        hasCloseButton
      >
        <ModalDialog.Header>
          <ModalDialog.Title>{modalTitle}</ModalDialog.Title>
        </ModalDialog.Header>

        <Form noValidate validated={validated} onSubmit={handleSubmit}>
          <ModalDialog.Body className="body-container h-100">
            {isRetryMode && (
              <Alert variant="warning" data-testid="session-retry-alert">
                {retryMessage || SESSION_CREATION_FAILED_MESSAGE}
              </Alert>
            )}
            <Form.Group className="mb-3">
              <Form.Control
                type="text"
                floatingLabel="Session name"
                name="sessionName"
                data-testid="session_name_input"
                value={formData.sessionName}
                onChange={handleInputChange}
                disabled={isRetryMode}
                required
              />
            </Form.Group>

            {/* The license is not shown; only explain why the session cannot be created without one. */}
            {isMissingLicense && !isRetryMode && (
              <Form.Group className="mb-3">
                {isLoadingLicense && (
                  <p className="mb-0 small" data-testid="session-license-loading">Loading license...</p>
                )}
                {!isLoadingLicense && isErrorLicense && (
                  <div className="invalid-feedback d-block" role="alert">
                    Unable to load licenses. Please refresh and try again.
                  </div>
                )}
                {!isLoadingLicense && !isErrorLicense && (
                  <Alert variant="warning" className="mb-0" data-testid="session-no-license-alert">
                    {NO_COVERING_LICENSE_MESSAGE}
                  </Alert>
                )}
              </Form.Group>
            )}

            <Row>
              <Col>
                <Form.Group>
                  <Form.Control
                    type="date"
                    floatingLabel="Start date"
                    name="startDate"
                    data-testid="start_date_input"
                    value={formData.startDate}
                    onChange={handleInputChange}
                    disabled={isRetryMode}
                  />
                </Form.Group>
              </Col>
            </Row>

            <div className="d-flex justify-content-end mt-4">
              <ModalCloseButton
                className="btntpz btn-text btn-tertiary mr-2"
                onClick={handleClose}
                disabled={isBusy}
              >
                Cancel
              </ModalCloseButton>

              {isRetryMode ? (
                <Button type="submit" disabled={isRetrying}>
                  {isRetrying ? 'Retrying...' : 'Retry'}
                </Button>
              ) : (
                <Button
                  type="submit"
                  disabled={isLoading || isMissingLicense}
                >
                  {getSubmitButtonText()}
                </Button>
              )}
            </div>
          </ModalDialog.Body>
        </Form>
      </ModalDialog>

      <Toast
        onClose={() => setShowToast(false)}
        show={showToast}
        delay={5000}
        autohide
      >
        {toastMessage}
      </Toast>
    </>
  );
};

AddSessionModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onSubmit: PropTypes.func.isRequired,
  isLoading: PropTypes.bool,
  sessionData: PropTypes.shape({
    sessionId: PropTypes.string,
    sessionName: PropTypes.string,
    startDate: PropTypes.string,
  }),
  isEditing: PropTypes.bool,
  showToast: PropTypes.bool,
  setShowToast: PropTypes.func,
  toastMessage: PropTypes.string,
  license: PropTypes.shape({
    licenseId: PropTypes.number,
    licenseName: PropTypes.string,
  }),
  isLoadingLicense: PropTypes.bool,
  isErrorLicense: PropTypes.bool,
  isRetryable: PropTypes.bool,
  onRetry: PropTypes.func,
  isRetrying: PropTypes.bool,
  retryMessage: PropTypes.string,
};

AddSessionModal.defaultProps = {
  isLoading: false,
  sessionData: null,
  isEditing: false,
  showToast: false,
  setShowToast: () => {},
  toastMessage: '',
  license: null,
  isLoadingLicense: false,
  isErrorLicense: false,
  isRetryable: false,
  onRetry: () => {},
  isRetrying: false,
  retryMessage: '',
};

export default AddSessionModal;

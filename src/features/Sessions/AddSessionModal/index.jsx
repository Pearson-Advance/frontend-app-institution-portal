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
import { Button, Select } from 'react-paragon-topaz';

import { SESSION_CREATION_FAILED_MESSAGE } from 'features/Sessions/data/utils';

const EMPTY_OPTIONS = [];

const initialFormData = {
  sessionName: '',
  startDate: '',
  selectedLicense: null,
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
  licenseOptions = EMPTY_OPTIONS,
  isLoadingLicenses,
  isErrorLicenses,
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
      const matchedLicense = licenseOptions.find(
        (opt) => opt.value === sessionData.licenseId,
      ) || null;

      setFormData({
        sessionName: sessionData.sessionName || '',
        startDate: sessionData.startDate ? sessionData.startDate.split('T')[0] : '',
        selectedLicense: matchedLicense,
      });
    } else {
      setFormData({
        ...initialFormData,
        selectedLicense: licenseOptions.length === 1 ? licenseOptions[0] : null,
      });
    }
  }, [isOpen, isEditing, sessionData, licenseOptions]);

  useEffect(() => {
    if (!isOpen || isEditing || licenseOptions.length !== 1) { return; }

    setFormData((prev) => (
      prev.selectedLicense ? prev : { ...prev, selectedLicense: licenseOptions[0] }
    ));
  }, [isOpen, isEditing, licenseOptions]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleLicenseChange = (option) => {
    setFormData((prev) => ({
      ...prev,
      selectedLicense: option,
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

    if (form.checkValidity() === false || (!isEditing && !formData.selectedLicense)) {
      e.stopPropagation();
      setValidated(true);
      return;
    }

    await onSubmit({
      ...formData,
      licenseId: formData.selectedLicense?.value,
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

            {!isEditing && (
              <Form.Group className="mb-3 mr-2">
                <Select
                  placeholder="Select a license"
                  name="licenseId"
                  className="select"
                  options={licenseOptions}
                  onChange={handleLicenseChange}
                  value={formData.selectedLicense}
                  isLoading={isLoadingLicenses}
                  isDisabled={isLoadingLicenses || isErrorLicenses || isRetryMode}
                />
                {isErrorLicenses && (
                  <div className="invalid-feedback d-block" role="alert">
                    Unable to load licenses. Please refresh and try again.
                  </div>
                )}
                {!isErrorLicenses && validated && !formData.selectedLicense && (
                  <div className="invalid-feedback d-block">
                    Please select a license.
                  </div>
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
                  disabled={isLoading || (!isEditing && !formData.selectedLicense)}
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
    licenseId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  }),
  isEditing: PropTypes.bool,
  showToast: PropTypes.bool,
  setShowToast: PropTypes.func,
  toastMessage: PropTypes.string,
  licenseOptions: PropTypes.arrayOf(PropTypes.shape({
    value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
    label: PropTypes.string.isRequired,
  })),
  isLoadingLicenses: PropTypes.bool,
  isErrorLicenses: PropTypes.bool,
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
  licenseOptions: EMPTY_OPTIONS,
  isLoadingLicenses: false,
  isErrorLicenses: false,
  isRetryable: false,
  onRetry: () => {},
  isRetrying: false,
  retryMessage: '',
};

export default AddSessionModal;

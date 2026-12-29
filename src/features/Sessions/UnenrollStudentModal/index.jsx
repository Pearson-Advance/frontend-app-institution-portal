import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { ModalDialog, ModalCloseButton, Spinner } from '@openedx/paragon';
import { Button } from 'react-paragon-topaz';
import { logError } from '@edx/frontend-platform/logging';

import {
  useUnenrollRunEnrollmentMutation,
  UNENROLL_CONFLICT_CODE,
  UNENROLL_INCOMPLETE_CODE,
} from 'features/Sessions/data/sessionsApi';
import { extractApiErrorMessage } from 'features/Sessions/data/utils';

const learnerLabel = ({ username, email }) => username || email || 'this student';

/**
 * Outcome of a 409: `conflict` means nothing changed because the learner launched a lab;
 * `incomplete` means a class was blocked mid-way and the partial result was saved.
 * Either way, Global Staff must clear the blocking classes in the Ops Portal and the
 * admin unenrolls again (never `retry`, which only re-runs the enrollment).
 */
const getBlockedState = (error) => {
  if (error?.status !== 409) { return null; }
  const code = error?.data?.code;
  return {
    type: code === UNENROLL_INCOMPLETE_CODE ? UNENROLL_INCOMPLETE_CODE : UNENROLL_CONFLICT_CODE,
    detail: error?.data?.detail,
    classes: error?.data?.classesWithLaunchedLabs || [],
  };
};

/**
 * Confirms and unenrolls a learner from every class of a session through
 * `POST offering-run-enrollments/{id}/unenroll/`. When the backend blocks it (409),
 * the modal stays open and lists the classes the learner must be cleared from first.
 */
const UnenrollStudentModal = ({
  isOpen,
  onClose,
  enrollment,
  sessionName,
  onShowToast,
}) => {
  const [blocked, setBlocked] = useState(null);
  const [unenroll, { isLoading }] = useUnenrollRunEnrollmentMutation();

  useEffect(() => {
    if (!isOpen) { setBlocked(null); }
  }, [isOpen]);

  if (!enrollment) { return null; }

  const learner = learnerLabel(enrollment);

  const handleUnenroll = async () => {
    try {
      await unenroll(enrollment.id).unwrap();
      onShowToast(`${learner} was unenrolled from the session.`);
      onClose();
    } catch (error) {
      logError(error);
      const blockedState = getBlockedState(error);
      if (blockedState) {
        setBlocked(blockedState);
        return;
      }
      onShowToast(extractApiErrorMessage(error, 'The student could not be unenrolled.'));
      onClose();
    }
  };

  const renderBlocked = () => (
    <div data-testid="unenroll-blocked">
      <p className="text-danger">
        {blocked.type === UNENROLL_INCOMPLETE_CODE
          ? `${learner} was unenrolled from some classes only. The platform blocked the rest.`
          : `${learner} launched a lab in the following classes, so nothing was changed.`}
      </p>
      {blocked.detail && <p className="small">{blocked.detail}</p>}
      {blocked.classes.length > 0 && (
        <table className="table table-sm small" data-testid="unenroll-blocking-classes">
          <thead>
            <tr>
              <th>Class</th>
              <th>Course</th>
              <th>Student</th>
              <th>Email</th>
              <th>Lab type</th>
            </tr>
          </thead>
          <tbody>
            {blocked.classes.map((row) => (
              <tr key={row.classId}>
                <td>{row.className || row.classId}</td>
                <td>{row.courseName || '-'}</td>
                <td>{row.studentName || '-'}</td>
                <td>{row.studentEmail || '-'}</td>
                <td>{row.labType || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="small mb-0">
        Ask Global Staff to unenroll the student from these classes in the Ops Portal,
        then unenroll again to complete it.
      </p>
    </div>
  );

  return (
    <ModalDialog
      title="Unenroll student"
      isOpen={isOpen}
      onClose={onClose}
      isOverflowVisible={false}
      size={blocked ? 'lg' : 'md'}
      hasCloseButton
    >
      <ModalDialog.Header>
        <ModalDialog.Title>Unenroll student</ModalDialog.Title>
      </ModalDialog.Header>

      <ModalDialog.Body>
        <p className="text-uppercase font-weight-bold sub-title">
          Session: {sessionName}
        </p>
        {blocked ? renderBlocked() : (
          <p>
            {`${learner} will be unenrolled from every class of this session and their seats released. `}
            The session is kept.
          </p>
        )}
      </ModalDialog.Body>

      <ModalDialog.Footer>
        <ModalCloseButton className="btntpz btn-text btn-tertiary mr-2" onClick={onClose} disabled={isLoading}>
          {blocked ? 'Close' : 'Cancel'}
        </ModalCloseButton>
        <Button className="btn-danger" onClick={handleUnenroll} disabled={isLoading}>
          {isLoading && (
            <Spinner animation="border" size="sm" className="mr-2" screenReaderText="loading" />
          )}
          {blocked ? 'Unenroll again' : 'Unenroll'}
        </Button>
      </ModalDialog.Footer>
    </ModalDialog>
  );
};

UnenrollStudentModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  enrollment: PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
    username: PropTypes.string,
    email: PropTypes.string,
  }),
  sessionName: PropTypes.string,
  onShowToast: PropTypes.func,
};

UnenrollStudentModal.defaultProps = {
  enrollment: null,
  sessionName: '',
  onShowToast: () => {},
};

export default UnenrollStudentModal;

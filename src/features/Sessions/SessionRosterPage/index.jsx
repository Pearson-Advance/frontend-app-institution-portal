import React, { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  Alert, Container, Dropdown, Icon, IconButton, Pagination, Toast, useToggle,
} from '@openedx/paragon';
import { MoreVert } from '@openedx/paragon/icons';
import { logError } from '@edx/frontend-platform/logging';
import { Button } from 'react-paragon-topaz';

import AddSessionModal from 'features/Sessions/AddSessionModal';
import DeleteModal from 'features/Common/DeleteModal';
import EnrollStudentModal from 'features/Sessions/EnrollStudentModal';
import FailedEnrollmentsModal from 'features/Sessions/FailedEnrollmentsModal';
import UnenrollStudentModal from 'features/Sessions/UnenrollStudentModal';
import SessionInfoHeader from 'features/Sessions/SessionInfoHeader';
import SessionRosterTable from 'features/Sessions/SessionRosterTable';

import {
  useGetSessionDetailQuery,
  useGetSessionEnrollmentsQuery,
  useGetFailedRunEnrollmentsQuery,
  useDeleteSessionMutation,
} from 'features/Sessions/data/sessionsApi';
import { useEditSession, useRetrySession } from 'features/Sessions/hooks';
import {
  extractApiErrorMessage,
  getSessionClassesPath,
  isSessionCreationFailed,
} from 'features/Sessions/data/utils';
import { initialPage, sessionModalDeleteText } from 'features/constants';
import { useInstitutionIdQueryParam } from 'hooks';

/**
 * Roster of a session: the learners currently enrolled in it, with the session actions
 * (edit, delete, view classes) and the invitation of new students.
 */
const SessionRosterPage = () => {
  const navigate = useNavigate();
  const { sessionId } = useParams();

  const sessionIdDecoded = decodeURIComponent(sessionId);
  const [searchParams] = useSearchParams();
  const programId = searchParams.get('programId');
  const backLink = programId ? `/programs/${encodeURIComponent(programId)}` : '/sessions';
  const addQueryParam = useInstitutionIdQueryParam();
  const institutionRef = useRef(undefined);

  const [currentPage, setCurrentPage] = useState(initialPage);
  const [isOpenEditSessionModal, openEditSessionModal, closeEditSessionModal] = useToggle(false);
  const [isOpenEnrollModal, openEnrollModal, closeEnrollModal] = useToggle(false);
  const [isOpenFailedModal, openFailedModal, closeFailedModal] = useToggle(false);
  const [isOpenDeleteModal, openDeleteModal, closeDeleteModal] = useToggle(false);
  const [toastMessage, setToastMessage] = useState('');
  const [enrollmentToUnenroll, setEnrollmentToUnenroll] = useState(null);

  const [deleteSession, { isLoading: isDeleting }] = useDeleteSessionMutation();

  const { handleSubmit: handleEditSession, isLoading: isEditing } = useEditSession({
    sessionId: sessionIdDecoded,
    onShowToast: setToastMessage,
    onClose: closeEditSessionModal,
  });

  const { handleRetry, isLoading: isRetrying } = useRetrySession({
    sessionId: sessionIdDecoded,
    onShowToast: setToastMessage,
  });

  const institution = useSelector((state) => state.main.selectedInstitution);
  const {
    data: sessionInfo = {
      id: '',
      name: '-',
      offeringName: '-',
      studentsEnrolled: 0,
      classes: [],
      startDate: null,
      endDate: null,
    },
  } = useGetSessionDetailQuery(
    { sessionId: sessionIdDecoded, institutionId: institution?.id },
    { skip: !institution?.id || !sessionIdDecoded },
  );

  const {
    data: enrollments = { results: [], count: 0, numPages: 0 },
    isFetching: isLoadingEnrollments,
    isError: isErrorEnrollments,
    refetch: refetchEnrollments,
  } = useGetSessionEnrollmentsQuery(
    { offeringRunId: sessionIdDecoded, page: currentPage },
    { skip: !sessionIdDecoded },
  );

  const { data: failedEnrollments } = useGetFailedRunEnrollmentsQuery(
    { offeringRunId: sessionIdDecoded },
    { skip: !sessionIdDecoded },
  );
  const failedEnrollmentsCount = failedEnrollments?.count ?? 0;

  const handleViewClasses = () => {
    navigate(addQueryParam(getSessionClassesPath(sessionIdDecoded, programId)));
  };

  const handleDeleteSession = async () => {
    try {
      await deleteSession(sessionIdDecoded).unwrap();
      closeDeleteModal();
      navigate(addQueryParam(backLink));
    } catch (error) {
      logError(error);
      closeDeleteModal();
      setToastMessage(extractApiErrorMessage(error, 'Session could not be deleted.'));
    }
  };

  useEffect(() => {
    if (institution?.id !== undefined && institutionRef.current === undefined) {
      institutionRef.current = institution.id;
    }

    if (institution?.id !== institutionRef.current) {
      navigate(addQueryParam('/programs'));
    }
  }, [institution, navigate, addQueryParam]);

  return (
    <Container className="px-5 mt-3">
      <Toast
        onClose={() => setToastMessage('')}
        show={!!toastMessage}
        className="toast-message"
        data-testid="session-roster-toast"
      >
        {toastMessage}
      </Toast>

      <SessionInfoHeader sessionInfo={sessionInfo} backLink={backLink} />

      {isSessionCreationFailed(sessionInfo) && (
        <Alert
          variant="danger"
          data-testid="session-creation-failed-alert"
          actions={[
            <Button key="retry" onClick={handleRetry} disabled={isRetrying}>
              {isRetrying ? 'Retrying...' : 'Retry creation'}
            </Button>,
          ]}
        >
          <Alert.Heading>Session creation incomplete</Alert.Heading>
          <p className="mb-0">
            Some course classes failed to initialize. Retry the creation to complete this session.
          </p>
        </Alert>
      )}

      {failedEnrollmentsCount > 0 && (
        <Alert
          variant="warning"
          data-testid="session-failed-enrollments-alert"
          actions={[
            <Button key="retry-enrollments" onClick={openFailedModal}>
              Retry enrollments
            </Button>,
          ]}
        >
          <Alert.Heading>
            {failedEnrollmentsCount} learner(s) with an incomplete enrollment
          </Alert.Heading>
          <p className="mb-0">
            Their enrollment stopped before finishing all the classes of this session.
            Retry it to enroll them in the missing classes.
          </p>
        </Alert>
      )}

      <div className="d-flex justify-content-end align-items-center my-3">
        <Button onClick={openEnrollModal} className="mr-3">
          <i className="fa-solid fa-user-plus mr-2" />
          Invite students
        </Button>
        <Dropdown className="dropdowntpz">
          <Dropdown.Toggle
            id="session-roster-actions"
            as={IconButton}
            src={MoreVert}
            iconAs={Icon}
            variant="primary"
            data-testid="session-actions"
            alt="menu for actions"
          />
          <Dropdown.Menu>
            <Dropdown.Item onClick={openEditSessionModal}>
              <i className="fa-solid fa-pencil mr-2 mb-1" />
              Edit session
            </Dropdown.Item>
            <Dropdown.Item onClick={handleViewClasses}>
              <i className="fa-regular fa-chalkboard mr-2 mb-1" />
              View classes
            </Dropdown.Item>
            <Dropdown.Item onClick={openDeleteModal} className="text-danger">
              <i className="fa-regular fa-trash mr-2 mb-1" />
              Delete session
            </Dropdown.Item>
          </Dropdown.Menu>
        </Dropdown>

        <AddSessionModal
          isOpen={isOpenEditSessionModal}
          onClose={closeEditSessionModal}
          onSubmit={handleEditSession}
          isLoading={isEditing}
          sessionData={{
            sessionId: sessionIdDecoded,
            sessionName: sessionInfo.name,
            startDate: sessionInfo.startDate,
          }}
          isEditing
        />
        <EnrollStudentModal
          isOpen={isOpenEnrollModal}
          onClose={closeEnrollModal}
          sessionId={sessionIdDecoded}
          sessionName={sessionInfo.name}
        />
        <FailedEnrollmentsModal
          isOpen={isOpenFailedModal}
          onClose={closeFailedModal}
          sessionId={sessionIdDecoded}
          sessionName={sessionInfo.name}
          onShowToast={setToastMessage}
        />
        <UnenrollStudentModal
          isOpen={!!enrollmentToUnenroll}
          onClose={() => setEnrollmentToUnenroll(null)}
          enrollment={enrollmentToUnenroll}
          sessionName={sessionInfo.name}
          onShowToast={setToastMessage}
        />
        <DeleteModal
          isLoading={isDeleting}
          isOpen={isOpenDeleteModal}
          onClose={closeDeleteModal}
          handleDelete={handleDeleteSession}
          title={sessionModalDeleteText.title}
          textModal={sessionModalDeleteText.body}
        />
      </div>

      <div className="page-content-container px-2">
        {isErrorEnrollments ? (
          <Alert variant="danger" className="my-3" data-testid="session-roster-error">
            <p className="mb-2">The students of this session could not be loaded.</p>
            <Button variant="outline-primary" size="sm" onClick={refetchEnrollments}>
              Try again
            </Button>
          </Alert>
        ) : (
          <>
            <SessionRosterTable
              isLoading={isLoadingEnrollments}
              count={enrollments.count}
              data={enrollments.results}
              onUnenroll={setEnrollmentToUnenroll}
            />
            {enrollments.numPages > 1 && (
              <Pagination
                paginationLabel="paginationNavigation"
                pageCount={enrollments.numPages}
                currentPage={currentPage}
                onPageSelect={setCurrentPage}
                variant="reduced"
                className="mx-auto pagination-table"
                size="small"
              />
            )}
          </>
        )}
      </div>
    </Container>
  );
};

export default SessionRosterPage;

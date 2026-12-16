import React, { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  Alert, Container, Toast, useToggle,
} from '@openedx/paragon';
import { Button } from 'react-paragon-topaz';

import LinkWithQuery from 'features/Main/LinkWithQuery';
import AddSessionModal from 'features/Sessions/AddSessionModal';
import EnrollStudentModal from 'features/Sessions/EnrollStudentModal';
import FailedEnrollmentsModal from 'features/Sessions/FailedEnrollmentsModal';
import SessionDetailTable from 'features/Sessions/SessionDetailTable';

import {
  useGetSessionDetailQuery,
  useGetSessionClassesQuery,
  useGetFailedRunEnrollmentsQuery,
} from 'features/Sessions/data/sessionsApi';
import { useEditSession, useRetrySession } from 'features/Sessions/hooks';
import { isSessionCreationFailed } from 'features/Sessions/data/utils';
import { useInstitutionIdQueryParam } from 'hooks';

import { formatUTCDate } from 'helpers';

const SessionDetailPage = () => {
  const navigate = useNavigate();
  const { sessionId } = useParams();

  const sessionIdDecoded = decodeURIComponent(sessionId);
  const [searchParams] = useSearchParams();
  const programId = searchParams.get('programId');
  const backLink = programId ? `/programs/${encodeURIComponent(programId)}` : '/sessions';
  const addQueryParam = useInstitutionIdQueryParam();
  const institutionRef = useRef(undefined);

  const [isOpenEditSessionModal, openEditSessionModal, closeEditSessionModal] = useToggle(false);
  const [isOpenEnrollModal, openEnrollModal, closeEnrollModal] = useToggle(false);
  const [isOpenFailedModal, openFailedModal, closeFailedModal] = useToggle(false);
  const [toastMessage, setToastMessage] = useState('');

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
    data: sessionClasses = { results: [], count: 0 },
    isFetching: isLoadingClasses,
    isError: isErrorClasses,
    refetch: refetchClasses,
  } = useGetSessionClassesQuery(
    { sessionId: sessionIdDecoded, institutionId: institution?.id },
    {
      skip: !institution?.id || !sessionIdDecoded,
      // Instructors can be changed on another page, so reload when coming back.
      refetchOnMountOrArgChange: true,
    },
  );

  const { data: failedEnrollments } = useGetFailedRunEnrollmentsQuery(
    { offeringRunId: sessionIdDecoded },
    { skip: !sessionIdDecoded },
  );
  const failedEnrollmentsCount = failedEnrollments?.count ?? 0;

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
        data-testid="session-detail-toast"
      >
        {toastMessage}
      </Toast>
      <div className="d-flex justify-content-between mb-3 flex-column flex-sm-row">
        <div className="d-flex align-items-center mb-3">
          <LinkWithQuery to={backLink} className="mr-3 link">
            <i className="fa-solid fa-arrow-left" />
          </LinkWithQuery>
          <div>
            <h3 className="h2 mb-0 session-title">Session: {sessionInfo.name}</h3>
            <span className="text-muted small">Program: {sessionInfo.offeringName}</span>
            <p>
              {sessionInfo.startDate && (
              <span className="text-muted small">
                Start Date: {formatUTCDate(sessionInfo.startDate)}
              </span>
              )}
              {sessionInfo.endDate && (
              <span className="text-muted small ml-2">
                End Date: {formatUTCDate(sessionInfo.endDate)}
              </span>
              )}
            </p>
          </div>
        </div>

        <div className="card-container d-flex justify-content-around align-items-center">
          <div className="d-flex flex-column align-items-center">
            <p className="title">Students enrolled</p>
            <span className="value">{sessionInfo.studentsEnrolled ?? 0}</span>
          </div>
          <div className="separator mx-4" />
          <div className="d-flex flex-column align-items-center">
            <p className="title">Number of classes</p>
            <span className="value">{sessionInfo.classes?.length || 0}</span>
          </div>
        </div>
      </div>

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
        <Button onClick={openEnrollModal} variant="outline-primary" className="mr-3 btn-outline-primary">
          Enroll student
        </Button>
        <Button
          onClick={openEditSessionModal}
        >
          Edit session
        </Button>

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
      </div>

      <div className="page-content-container px-2">
        {isErrorClasses ? (
          <Alert variant="danger" className="my-3" data-testid="session-classes-error">
            <p className="mb-2">The classes of this session could not be loaded.</p>
            <Button variant="outline-primary" size="sm" onClick={refetchClasses}>
              Try again
            </Button>
          </Alert>
        ) : (
          <SessionDetailTable
            isLoading={isLoadingClasses}
            count={sessionClasses.count}
            data={sessionClasses.results}
            sessionId={sessionIdDecoded}
            onClassUpdated={refetchClasses}
            onShowToast={setToastMessage}
          />
        )}
      </div>
    </Container>
  );
};

export default SessionDetailPage;

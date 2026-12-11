import React, {
  useState, useEffect, useRef, useCallback,
} from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  Alert,
  Container,
  Pagination,
  useToggle,
} from '@openedx/paragon';
import { Button } from 'react-paragon-topaz';

import LinkWithQuery from 'features/Main/LinkWithQuery';
import AddSessionModal from 'features/Sessions/AddSessionModal';
import ProgramDetailTable from 'features/Programs/ProgramDetailTable';

import { useGetProgramDetailQuery, useGetInstitutionLicensesQuery } from 'features/Programs/data/programsApi';
import { useGetSessionsByOfferingQuery } from 'features/Sessions/data/sessionsApi';
import { useCreateSession } from 'features/Sessions/hooks';
import { initialPage } from 'features/constants';
import { useInstitutionIdQueryParam } from 'hooks';

const EMPTY_LICENSE_OPTIONS = [];

const ProgramDetailPage = () => {
  const navigate = useNavigate();
  const { programId } = useParams();

  const programIdDecoded = decodeURIComponent(programId);
  const addQueryParam = useInstitutionIdQueryParam();

  const institutionRef = useRef(undefined);
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [isOpenAddModal, openAddModal, closeAddModal] = useToggle(false);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  const institution = useSelector((state) => state.main.selectedInstitution);

  const {
    data: programInfo = {
      name: '-',
      runsCount: 0,
    },
    isError: isErrorProgram,
    refetch: refetchProgram,
  } = useGetProgramDetailQuery(
    { programId: programIdDecoded, institutionId: institution?.id },
    { skip: !institution?.id || !programIdDecoded },
  );

  const {
    data: sessionsResponse = { results: [], count: 0, numPages: 0 },
    isLoading: isLoadingSessions,
  } = useGetSessionsByOfferingQuery(
    {
      institutionId: institution?.id,
      offeringId: programIdDecoded,
      page: currentPage,
    },
    { skip: !institution?.id || !programIdDecoded },
  );

  const {
    data: licenseOptions = EMPTY_LICENSE_OPTIONS,
    isLoading: isLoadingLicenses,
    isError: isErrorLicenses,
  } = useGetInstitutionLicensesQuery(
    { institutionId: institution?.id },
    { skip: !institution?.id },
  );

  const handleShowToast = useCallback((message) => {
    setToastMessage(message);
    setShowToast(true);
  }, []);

  const {
    handleSubmit: handleCreateSession,
    handleRetry: handleRetrySession,
    handleClose: handleCloseAddModal,
    isLoading: isCreatingSession,
    isRetrying: isRetryingSession,
    isRetryable,
    retryMessage,
  } = useCreateSession({
    offeringId: programIdDecoded,
    institutionId: institution?.id,
    onShowToast: handleShowToast,
    onClose: closeAddModal,
  });

  const handlePagination = (targetPage) => {
    setCurrentPage(targetPage);
  };

  const handleViewCourses = () => {
    navigate(addQueryParam(`/programs/${encodeURIComponent(programIdDecoded)}/courses`));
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
      <div className="d-flex justify-content-between mb-3 flex-column flex-sm-row">
        <div className="d-flex align-items-center mb-3">
          <LinkWithQuery to="/programs" className="mr-3 link">
            <i className="fa-solid fa-arrow-left" />
          </LinkWithQuery>
          <h3 className="h2 mb-0 program-title">Program: {programInfo.name || '-'}</h3>
        </div>

        <div className="card-container d-flex justify-content-around align-items-center">
          <div className="d-flex flex-column align-items-center">
            <p className="title">Students enrolled</p>
            <span className="value">
              {!isErrorProgram && Number.isFinite(programInfo.studentsEnrolled) ? programInfo.studentsEnrolled : '-'}
            </span>
          </div>
          <div className="separator mx-4" />
          <div className="d-flex flex-column align-items-center">
            <p className="title">Sessions</p>
            <span className="value">{programInfo.runsCount ?? 0}</span>
          </div>
        </div>
      </div>

      {isErrorProgram && (
        <Alert variant="danger" className="my-3" data-testid="program-detail-error">
          <p className="mb-2">The details of this program could not be loaded.</p>
          <Button variant="outline-primary" size="sm" onClick={refetchProgram}>
            Try again
          </Button>
        </Alert>
      )}

      <div className="d-flex justify-content-end align-items-center my-3">
        <Button
          className="text-decoration-none btn-outline-primary mr-3"
          variant="outline-primary"
          onClick={handleViewCourses}
        >
          View courses
        </Button>
        <Button onClick={openAddModal}>Add session</Button>
        <AddSessionModal
          isOpen={isOpenAddModal}
          onClose={handleCloseAddModal}
          onSubmit={handleCreateSession}
          isLoading={isCreatingSession}
          isRetryable={isRetryable}
          retryMessage={retryMessage}
          onRetry={handleRetrySession}
          isRetrying={isRetryingSession}
          showToast={showToast}
          setShowToast={setShowToast}
          toastMessage={toastMessage}
          licenseOptions={licenseOptions}
          isLoadingLicenses={isLoadingLicenses}
          isErrorLicenses={isErrorLicenses}
        />
      </div>

      <div className="page-content-container px-2">
        <ProgramDetailTable
          isLoading={isLoadingSessions}
          count={sessionsResponse.count}
          data={sessionsResponse.results}
          onShowToast={handleShowToast}
        />
        {sessionsResponse.numPages > 1 && (
          <Pagination
            paginationLabel="paginationNavigation"
            pageCount={sessionsResponse.numPages}
            currentPage={currentPage}
            onPageSelect={handlePagination}
            variant="reduced"
            className="mx-auto pagination-table"
            size="small"
          />
        )}
      </div>
    </Container>
  );
};

export default ProgramDetailPage;

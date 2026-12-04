import React, { useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Alert, Container } from '@openedx/paragon';
import { getConfig } from '@edx/frontend-platform';

import LinkWithQuery from 'features/Main/LinkWithQuery';
import ProgramCoursesTable from 'features/Programs/ProgramCoursesTable';

import { useGetProgramDetailQuery } from 'features/Programs/data/programsApi';
import { useInstitutionIdQueryParam } from 'hooks';

const EMPTY_PROGRAM = { name: '-', courses: [] };

const ProgramCoursesPage = () => {
  const navigate = useNavigate();
  const { programId } = useParams();

  const programIdDecoded = decodeURIComponent(programId);
  const addQueryParam = useInstitutionIdQueryParam();
  // Per-course and seat metrics depend on a backend follow-up, so they stay hidden until it ships.
  const showCourseMetrics = Boolean(getConfig().PSS_PROGRAM_COURSE_METRICS);

  const institutionRef = useRef(undefined);

  const institution = useSelector((state) => state.main.selectedInstitution);

  const {
    data: programInfo = EMPTY_PROGRAM,
    isLoading,
    isError,
    error,
  } = useGetProgramDetailQuery(
    { programId: programIdDecoded, institutionId: institution?.id },
    { skip: !institution?.id || !programIdDecoded },
  );

  const courses = programInfo.courses || [];

  useEffect(() => {
    if (institution?.id !== undefined && institutionRef.current === undefined) {
      institutionRef.current = institution.id;
    }

    if (institution?.id !== institutionRef.current) {
      navigate(addQueryParam('/programs'));
    }
  }, [institution, navigate, addQueryParam]);

  const renderStatsCards = () => {
    const stats = showCourseMetrics
      ? [
        { title: 'Purchased', value: programInfo.purchasedSeats },
        { title: 'Consumed', value: programInfo.consumedSeats },
        { title: 'Enrolled', value: programInfo.studentsEnrolled },
        { title: 'Remaining', value: programInfo.remainingSeats },
      ]
      : [
        { title: 'Courses', value: programInfo.coursesCount ?? courses.length },
        { title: 'Sessions', value: programInfo.runsCount },
      ];

    return (
      <div className="card-container d-flex justify-content-around align-items-center">
        {stats.map(({ title, value }, index) => (
          <React.Fragment key={title}>
            {index > 0 && <div className="separator mx-3" />}
            <div className="d-flex flex-column align-items-center">
              <p className="title mb-0">{title}</p>
              <span className="value">{value ?? 0}</span>
            </div>
          </React.Fragment>
        ))}
      </div>
    );
  };

  const renderError = () => {
    const isNotFound = error?.status === 404;

    return (
      <Alert variant="danger" className="my-3" data-testid="program-courses-error">
        <p className="mb-2">
          {isNotFound
            ? 'This program is not available for the selected institution.'
            : 'The courses of this program could not be loaded. Please try again later.'}
        </p>
        <LinkWithQuery to="/programs" className="link">Back to programs</LinkWithQuery>
      </Alert>
    );
  };

  return (
    <Container className="px-5 mt-3">
      <div className="d-flex justify-content-between mb-3 flex-column flex-sm-row">
        <div className="d-flex align-items-center mb-3">
          <LinkWithQuery to="/programs" className="mr-3 link">
            <i className="fa-solid fa-arrow-left" />
          </LinkWithQuery>
          <div>
            <h3 className="h2 mb-0 program-title">Program: {programInfo.name || '-'}</h3>
            {programInfo.description && (
              <p className="text-muted small mb-0">{programInfo.description}</p>
            )}
          </div>
        </div>

        {!isError && renderStatsCards()}
      </div>

      <div className="page-content-container px-2 mt-4">
        {isError ? renderError() : (
          <ProgramCoursesTable
            isLoading={isLoading}
            count={courses.length}
            data={courses}
            showMetrics={showCourseMetrics}
          />
        )}
      </div>
    </Container>
  );
};

export default ProgramCoursesPage;

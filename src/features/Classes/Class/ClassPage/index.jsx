import React, {
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
} from 'react';
import PropTypes from 'prop-types';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { Container, Pagination } from '@openedx/paragon';
import { useDispatch, useSelector } from 'react-redux';
import { getConfig } from '@edx/frontend-platform';
import { logError } from '@edx/frontend-platform/logging';

import Table from 'features/Main/Table';
import InstructorCard from 'features/Classes/InstructorCard';
import ClassAnalyticsWidgets from 'features/Classes/ClassAnalyticsWidgets';
import Actions from 'features/Classes/Class/ClassPage/Actions';
import { Button } from 'react-paragon-topaz';

import { updateActiveTab } from 'features/Main/data/slice';
import { getColumns } from 'features/Classes/Class/ClassPage/columns';
import { fetchStudentsVouchers } from 'features/Students/data';

import {
  initialPage,
  VOUCHER_STATUS,
  VOUCHER_RULE_TYPES,
  VOUCHER_RULES,
} from 'features/constants';
import { getSupersetAnalyticsStatus } from 'features/Classes/data/api';
import { useGetClassesByCourseQuery } from 'features/Classes/data/classesApi';
import { useGetStudentsByClassQuery } from 'features/Students/data/studentsApi';

import { useInstitutionIdQueryParam } from 'hooks';

import 'features/Classes/Class/ClassPage/index.scss';

const isConfigEnabled = (value) => value === true || value === 'true';

const ClassPage = ({ variant }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { courseId, classId } = useParams();
  const isSessionVariant = variant === 'session';
  const queryParams = new URLSearchParams(location.search);
  const previousPage = queryParams.get('previous') || 'classes';
  const courseIdDecoded = decodeURIComponent(courseId);
  const classIdDecoded = decodeURIComponent(classId);

  const institutionRef = useRef(undefined);
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [isSupersetAnalyticsEnabled, setIsSupersetAnalyticsEnabled] = useState(false);
  const institution = useSelector((state) => state.main.selectedInstitution);
  const vouchers = useSelector((state) => state.students.vouchers?.results || []);
  const addQueryParam = useInstitutionIdQueryParam();

  const enableVoucherColumn = getConfig().PSS_ENABLE_ASSIGN_VOUCHER || false;
  const isAnalyticsWidgetsConfigured = isConfigEnabled(getConfig().ENABLE_CLASS_ANALYTICS_WIDGETS)
    || isConfigEnabled(getConfig().PSS_ENABLE_CLASS_ANALYTICS_WIDGETS);

  const handlePagination = (targetPage) => {
    setCurrentPage(targetPage);
  };

  const defaultClassInfo = useMemo(() => ({
    className: '',
  }), []);

  const { data: classesByCourse = [] } = useGetClassesByCourseQuery(
    { institutionId: institution.id, courseId: courseIdDecoded },
    { skip: !institution.id },
  );

  const {
    data: studentsData = {},
    isFetching: isLoadingStudents,
    refetch: refetchStudents,
  } = useGetStudentsByClassQuery(
    {
      institutionId: institution.id,
      page: currentPage,
      courseId: courseIdDecoded,
      classId: classIdDecoded,
    },
    { skip: !institution.id },
  );

  const {
    results: studentsList = [],
    count: studentsCount = 0,
    numPages: studentsNumPages = 0,
  } = studentsData;

  const classInfo = classesByCourse
    .find((classElement) => classElement?.classId === classIdDecoded) || defaultClassInfo;

  const displayVoucherOptions = classInfo.examSeriesCode;
  const isSessionClass = Boolean(classInfo.offeringRunId);

  /*
    TODO: Currently, it is not allowed to assign a voucher with the same exam_series_code
    to a user in more than one institution. When this restriction is lifted, this logic
    will need to be updated to support multiple vouchers with the same exam_series_code
    across different institutions.
  */
  const groupUserVouchersByInstitution = (apiVouchers, userId, currentInstitutionUuid) => {
    const userVouchers = apiVouchers.filter(v => v.user === userId);

    const sameInstitution = userVouchers.find(
      v => v.institutionUuid === currentInstitutionUuid,
    );

    const otherInstitution = userVouchers.find(
      v => v.institutionUuid !== currentInstitutionUuid,
    );

    return { sameInstitution, otherInstitution };
  };

  const determineVoucherRule = (sameInstitution, otherInstitution) => {
    if (!sameInstitution && !otherInstitution) {
      return VOUCHER_RULE_TYPES.NO_VOUCHER;
    }

    if (sameInstitution) {
      if (sameInstitution.status === VOUCHER_STATUS.AVAILABLE) {
        return VOUCHER_RULE_TYPES.SAME_AVAILABLE;
      }
      if (sameInstitution.status === VOUCHER_STATUS.REVOKED) {
        return VOUCHER_RULE_TYPES.SAME_REVOKED;
      }
    }

    if (otherInstitution) {
      if (otherInstitution.status === VOUCHER_STATUS.AVAILABLE) {
        return VOUCHER_RULE_TYPES.OTHER_AVAILABLE;
      }
      if (otherInstitution.status === VOUCHER_STATUS.REVOKED) {
        return VOUCHER_RULE_TYPES.OTHER_REVOKED;
      }
    }

    return VOUCHER_RULE_TYPES.DEFAULT;
  };

  const selectVoucherForDisplay = (sameInstitution, otherInstitution, ruleKey) => {
    if (ruleKey === VOUCHER_RULE_TYPES.SAME_AVAILABLE
      || ruleKey === VOUCHER_RULE_TYPES.SAME_REVOKED) {
      return sameInstitution;
    }

    return sameInstitution || otherInstitution || null;
  };

  const createVoucherInfo = (selectedVoucher, ruleKey) => {
    const ruleConfig = VOUCHER_RULES[ruleKey];

    return {
      ...selectedVoucher,
      ...ruleConfig,
    };
  };

  const mergeStudentsWithVouchers = () => {
    if (!studentsList?.length) {
      return [];
    }

    if (!vouchers?.length) {
      return studentsList.map(student => ({
        ...student,
        voucherInfo: createVoucherInfo(null, VOUCHER_RULE_TYPES.NO_VOUCHER),
      }));
    }

    if (!institution?.uuid) {
      return studentsList.map(student => ({
        ...student,
        voucherInfo: createVoucherInfo(null, VOUCHER_RULE_TYPES.DEFAULT),
      }));
    }

    return studentsList.map(student => {
      const { sameInstitution, otherInstitution } = groupUserVouchersByInstitution(
        vouchers,
        student.userId,
        institution.uuid,
      );

      const ruleKey = determineVoucherRule(sameInstitution, otherInstitution);
      const selectedVoucher = selectVoucherForDisplay(sameInstitution, otherInstitution, ruleKey);
      const voucherInfo = createVoucherInfo(selectedVoucher, ruleKey);

      return {
        ...student,
        voucherInfo,
      };
    });
  };

  const refreshStudentsList = useCallback(async () => {
    try {
      const studentsRefreshResult = await refetchStudents();

      if (studentsRefreshResult?.error) {
        logError(studentsRefreshResult.error);
        return;
      }

      if (institution.id && displayVoucherOptions) {
        await dispatch(fetchStudentsVouchers(displayVoucherOptions));
      }
    } catch (error) {
      logError(error);
    }
  }, [refetchStudents, institution.id, displayVoucherOptions, dispatch]);

  const COLUMNS = useMemo(() => (
    getColumns({
      displayVoucherOptions,
      enableVoucherColumn,
      onVoucherActionSuccess: refreshStudentsList,
      variant,
      isSessionClass,
    })
  ), [displayVoucherOptions, enableVoucherColumn, refreshStudentsList, variant, isSessionClass]);

  useEffect(() => {
    let isMounted = true;

    setIsSupersetAnalyticsEnabled(false);

    if (!isAnalyticsWidgetsConfigured) {
      return undefined;
    }

    const fetchAnalyticsStatus = async () => {
      try {
        const { data } = await getSupersetAnalyticsStatus();

        if (isMounted) {
          setIsSupersetAnalyticsEnabled(data?.enabled === true);
        }
      } catch (error) {
        if (isMounted) {
          setIsSupersetAnalyticsEnabled(false);
          logError(error);
        }
      }
    };

    fetchAnalyticsStatus();

    return () => {
      isMounted = false;
    };
  }, [isAnalyticsWidgetsConfigured]);

  useEffect(() => {
    const initialTitle = document.title;

    document.title = classIdDecoded;
    // Leaves a gap time space to prevent being override by ActiveTabUpdater component
    setTimeout(() => dispatch(updateActiveTab(isSessionVariant ? 'sessions' : 'classes')), 100);

    return () => {
      document.title = initialTitle;
    };
  }, [dispatch, classIdDecoded, isSessionVariant]);

  useEffect(() => {
    if (institution.id && displayVoucherOptions) {
      dispatch(fetchStudentsVouchers(displayVoucherOptions));
    }
  }, [dispatch, institution.id, displayVoucherOptions]);

  useEffect(() => {
    if (institution.id !== undefined && institutionRef.current === undefined) {
      institutionRef.current = institution.id;
    }

    if (institution.id !== institutionRef.current) {
      navigate(addQueryParam(isSessionVariant ? '/sessions' : '/courses'));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [institution, navigate]);

  return (
    <Container className="px-5 mt-3">
      <div className="d-flex justify-content-between mb-3 flex-column flex-sm-row">
        <div className="d-flex align-items-center mb-3">
          <Button onClick={() => navigate(-1)} className="mr-3 link back-arrow" variant="tertiary">
            <i className="fa-solid fa-arrow-left" />
          </Button>
          <h3 className="h2 mb-0 course-title">Class details: {classInfo.className}</h3>
        </div>
      </div>

      <div className="class-wrapper">
        <InstructorCard previousPage={previousPage}>
          {isSupersetAnalyticsEnabled && (
            <ClassAnalyticsWidgets classId={classIdDecoded} />
          )}
        </InstructorCard>
        <div>
          <div className="d-flex justify-content-end my-3 flex-wrap">
            <Actions previousPage={previousPage} variant={variant} />
          </div>
          <Table
            isLoading={isLoadingStudents}
            columns={COLUMNS}
            count={studentsCount}
            data={mergeStudentsWithVouchers()}
            text="No students were found for this class."
          />
          {studentsNumPages > 1 && (
          <Pagination
            paginationLabel="paginationNavigation"
            pageCount={studentsNumPages}
            currentPage={currentPage}
            onPageSelect={handlePagination}
            variant="reduced"
            className="mx-auto pagination-table"
            size="small"
          />
          )}
        </div>
      </div>
    </Container>
  );
};

ClassPage.propTypes = {
  variant: PropTypes.oneOf(['course', 'session']),
};

ClassPage.defaultProps = {
  variant: 'course',
};

export default ClassPage;

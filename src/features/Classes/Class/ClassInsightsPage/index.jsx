import React, {
  useEffect,
  useRef,
  useState,
} from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { embedDashboard } from '@superset-ui/embedded-sdk';
import { getConfig } from '@edx/frontend-platform';
import { logError } from '@edx/frontend-platform/logging';
import {
  Alert,
  Container,
  Spinner,
} from '@openedx/paragon';
import { Button } from 'react-paragon-topaz';

import { updateActiveTab } from 'features/Main/data/slice';
import { getClassDashboardToken } from 'features/Classes/data/api';
import { useGetClassesByCourseQuery } from 'features/Classes/data/classesApi';
import { useInstitutionIdQueryParam } from 'hooks';

import './index.scss';

const ClassInsightsPage = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { courseId, classId } = useParams();
  const courseIdDecoded = decodeURIComponent(courseId);
  const classIdDecoded = decodeURIComponent(classId);
  const selectedInstitution = useSelector((state) => state.main?.selectedInstitution);
  const addQueryParam = useInstitutionIdQueryParam();

  const mountPointRef = useRef(null);
  const [isEmbedding, setIsEmbedding] = useState(false);
  const [embedError, setEmbedError] = useState(null);
  const [embedHeight, setEmbedHeight] = useState(null);
  const [retryCounter, setRetryCounter] = useState(0);

  const {
    PSS_SUPERSET_DOMAIN: supersetDomain,
    PSS_CLASS_INSIGHTS_EMBEDDED_DASHBOARD_UUID: dashboardId,
  } = getConfig();
  const isConfigMissing = !supersetDomain || !dashboardId;

  const {
    data: classesByCourse = [],
    isFetching: isFetchingClasses,
    isError: isClassesError,
  } = useGetClassesByCourseQuery(
    { institutionId: selectedInstitution?.id, courseId: courseIdDecoded },
    { skip: !selectedInstitution?.id },
  );

  const classInfo = classesByCourse.find(
    (classElement) => classElement?.classId === classIdDecoded,
  );

  const isLoadingClassInfo = !selectedInstitution?.id || isFetchingClasses;
  const isClassNotFound = !isLoadingClassInfo && !isClassesError && !classInfo?.id;

  const backToClassPath = `/courses/${encodeURIComponent(courseIdDecoded)}/${encodeURIComponent(classIdDecoded)}`;
  const backToClassUrl = addQueryParam(backToClassPath);
  const pageTitle = classInfo?.className
    ? `Class Insights: ${classInfo.className}`
    : 'Class Insights';

  useEffect(() => {
    const initialTitle = document.title;
    document.title = pageTitle;
    const tabTimer = setTimeout(() => dispatch(updateActiveTab('classes')), 100);

    return () => {
      clearTimeout(tabTimer);
      document.title = initialTitle;
    };
  }, [dispatch, pageTitle]);

  const handleBack = () => {
    if (window.history.state?.idx > 0) {
      navigate(-1);
      return;
    }

    navigate(backToClassUrl, { replace: true });
  };

  useEffect(() => {
    const mountPoint = mountPointRef.current;
    setEmbedError(null);

    if (
      !mountPoint
      || isConfigMissing
      || isLoadingClassInfo
      || isClassesError
      || !classInfo?.id
      || !selectedInstitution?.id
    ) {
      if (mountPoint) {
        mountPoint.innerHTML = '';
      }
      setIsEmbedding(false);
      return undefined;
    }

    let isCancelled = false;
    let embeddedDashboard = null;
    let resizeInterval = null;
    let lastHeight = null;

    setIsEmbedding(true);
    setEmbedHeight(null);

    const syncScrollHeight = async () => {
      if (isCancelled || typeof embeddedDashboard?.getScrollSize !== 'function') {
        return;
      }

      try {
        const size = await embeddedDashboard.getScrollSize();
        const nextHeight = Math.ceil(Number(size?.height));

        if (
          !isCancelled
          && Number.isFinite(nextHeight)
          && nextHeight > 0
          && (lastHeight === null || Math.abs(nextHeight - lastHeight) > 4)
        ) {
          lastHeight = nextHeight;
          setEmbedHeight(nextHeight);
        }
      } catch (_error) {
        // Ignore transient errors while the iframe is initializing or tearing down.
      }
    };

    const mountDashboard = async () => {
      try {
        const result = await embedDashboard({
          id: dashboardId,
          supersetDomain,
          mountPoint,
          fetchGuestToken: async () => {
            const response = await getClassDashboardToken(classInfo.id, 'class_insights');
            const token = response?.data?.guestToken;

            if (!token) {
              throw new Error('Guest token missing from response');
            }

            return token;
          },
          dashboardUiConfig: {
            hideTitle: true,
            hideChartControls: false,
            filters: {
              visible: true,
              expanded: false,
            },
          },
        });

        if (isCancelled) {
          result?.unmount?.();
          mountPoint.innerHTML = '';
          return;
        }

        embeddedDashboard = result;
        setIsEmbedding(false);

        const iframe = mountPoint.querySelector('iframe');
        if (iframe) {
          iframe.setAttribute('scrolling', 'no');
        }

        syncScrollHeight();
        resizeInterval = setInterval(syncScrollHeight, 500);
        window.addEventListener('resize', syncScrollHeight);
      } catch (error) {
        if (isCancelled) {
          return;
        }

        // Log only non-sensitive metadata; never log guest token payloads.
        logError('Failed to embed Class Insights dashboard.', {
          classId: classInfo.id,
          status: error?.response?.status,
          code: error?.code,
        });
        mountPoint.innerHTML = '';
        setEmbedHeight(null);
        setEmbedError('Unable to load Class Insights right now. Please try again.');
        setIsEmbedding(false);
      }
    };

    mountDashboard();

    return () => {
      isCancelled = true;
      if (resizeInterval) {
        clearInterval(resizeInterval);
      }
      window.removeEventListener('resize', syncScrollHeight);
      embeddedDashboard?.unmount?.();
      mountPoint.innerHTML = '';
    };
  }, [
    classInfo?.id,
    selectedInstitution?.id,
    dashboardId,
    supersetDomain,
    isConfigMissing,
    isLoadingClassInfo,
    isClassesError,
    retryCounter,
  ]);

  const handleRetry = () => {
    setEmbedError(null);
    setRetryCounter((count) => count + 1);
  };

  const showErrorState = isConfigMissing || isClassesError || isClassNotFound || Boolean(embedError);
  let errorMessage = embedError;
  if (isConfigMissing) {
    errorMessage = 'Class Insights is not configured for this environment.';
  } else if (isClassesError || isClassNotFound) {
    errorMessage = 'We could not find this class for the selected institution.';
  }

  return (
    <Container className="px-5 mt-3 class-insights-page">
      <div className="d-flex justify-content-between mb-3 flex-column flex-sm-row">
        <div className="d-flex align-items-center mb-3">
          <Button
            onClick={handleBack}
            className="mr-3 link back-arrow"
            variant="tertiary"
            aria-label="Back to class"
          >
            <i className="fa-solid fa-arrow-left" />
          </Button>
          <h3 className="h2 mb-0 course-title">{pageTitle}</h3>
        </div>
      </div>

      {showErrorState && (
        <Alert variant="danger" data-testid="class-insights-error">
          <Alert.Heading>Unable to display Class Insights</Alert.Heading>
          <p className="mb-3">{errorMessage}</p>
          <div className="d-flex align-items-center">
            {embedError && !isConfigMissing && !isClassesError && !isClassNotFound && (
              <Button variant="primary" onClick={handleRetry} className="mr-3">
                Retry
              </Button>
            )}
            <Button variant="outline-primary" onClick={handleBack}>
              Back to class
            </Button>
          </div>
        </Alert>
      )}

      {!isConfigMissing && !isClassesError && !isClassNotFound && (
        <div className={embedError ? 'd-none' : 'class-insights-embed-wrapper'}>
          {(isLoadingClassInfo || isEmbedding) && (
            <div
              className="class-insights-loading-overlay d-flex justify-content-center align-items-center"
              data-testid="class-insights-loading"
            >
              <Spinner animation="border" screenReaderText="Loading Class Insights" />
            </div>
          )}
          <div
            ref={mountPointRef}
            className="class-insights-embed-container"
            data-testid="class-insights-embed-container"
            style={embedHeight ? { height: `${embedHeight}px` } : undefined}
          />
        </div>
      )}
    </Container>
  );
};

export default ClassInsightsPage;

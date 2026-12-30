import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  Routes,
  Route,
  Navigate,
  useLocation,
  useNavigate,
} from 'react-router-dom';

import { getConfig } from '@edx/frontend-platform';
import { Container, Spinner } from '@openedx/paragon';
import { Banner, getUserRoles, USER_ROLES } from 'react-paragon-topaz';

import CookiePolicyBanner from '@pearsonedunext/frontend-component-cookie-policy-banner';

import { Sidebar } from 'features/Main/Sidebar';
import { Header } from 'features/Main/Header';
import { Footer } from 'features/Main/Footer';
import ClassPage from 'features/Classes/Class/ClassPage';
import ClassInsightsRoute from 'features/Classes/Class/ClassInsightsPage/ClassInsightsRoute';
import ClassesPage from 'features/Classes/ClassesPage';
import BulkRegistrationPage from 'features/BulkRegistration/BulkRegistrationPage';
import CoursesPage from 'features/Courses/CoursesPage';
import LicensesPage from 'features/Licenses/LicensesPage';
import StudentsPage from 'features/Students/StudentsPage';
import StudentDetailPage from 'features/Students/StudentDetailPage';
import DashboardPage from 'features/Dashboard/DashboardPage';
import CoursesDetailPage from 'features/Courses/CoursesDetailPage';
import LicensesDetailPage from 'features/Licenses/LicensesDetailPage';
import InstructorsPage from 'features/Instructors/InstructorsPage';
import InstructorsDetailPage from 'features/Instructors/InstructorsDetailPage';
import ActiveTabUpdater from 'features/Main//ActiveTabUpdater';
import ManageInstructors from 'features/Instructors/ManageInstructors';
import InstitutionSelector from 'features/Main/InstitutionSelector';
import UnauthorizedPage from 'features/Main/UnauthorizedPage';
import ProgramsPage from 'features/Programs/ProgramsPage';
import SessionsPage from 'features/Sessions/SessionsPage';
import ProgramDetailPage from 'features/Programs/ProgramDetailPage';
import SessionDetailPage from 'features/Sessions/SessionDetailPage';
import SessionRosterPage from 'features/Sessions/SessionRosterPage';
import ProgramCoursesPage from 'features/Programs/ProgramCoursesPage';

import { fetchAnalyticsStatus, fetchInstitutionData } from 'features/Main/data/thunks';
import { updateSelectedInstitution } from 'features/Main/data/slice';

import {
  isConfigEnabled,
  useInstitutionIdQueryParam,
  useProgramsAccess,
} from 'hooks';
import { useResetClassesFiltersOnLeave } from 'features/Classes/hooks';

import { cookieText, INSTITUTION_QUERY_ID, RequestStatus } from 'features/constants';

import './index.scss';

const SessionClassPage = () => <ClassPage variant="session" />;

const Main = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const institutions = useSelector((state) => state.main.institution.data);
  const addQueryParam = useInstitutionIdQueryParam();
  const roles = getUserRoles();

  const searchParams = new URLSearchParams(location.search);

  const statusInstitutions = useSelector((state) => state.main.institution.status);
  const isLoadingInstitutions = statusInstitutions === RequestStatus.LOADING;

  const bannerText = getConfig().MAINTENANCE_BANNER_TEXT || '';

  const requiredRoles = [USER_ROLES.GLOBAL_STAFF, USER_ROLES.INSTITUTION_ADMIN];
  const isAuthorizedUser = requiredRoles.some(role => roles.includes(role));

  const programsEnabled = useProgramsAccess();
  const isClassInsightsConfigEnabled = isConfigEnabled(getConfig().PSS_ENABLE_CLASS_INSIGHTS);
  const selectedInstitution = useSelector((state) => state.main.selectedInstitution);

  useResetClassesFiltersOnLeave();

  useEffect(() => {
    dispatch(fetchInstitutionData());
  }, [dispatch]);

  useEffect(() => {
    if (isClassInsightsConfigEnabled) {
      dispatch(fetchAnalyticsStatus());
    }
  }, [dispatch, isClassInsightsConfigEnabled]);

  // Redirect to home when the active institution lacks the Programs feature and
  // the user is on a programs/sessions route (e.g. after switching institution).
  useEffect(() => {
    const isProgramsRoute = /^\/(programs|sessions)(\/|$)/.test(location.pathname);

    if (isProgramsRoute && selectedInstitution?.id && !programsEnabled) {
      navigate(addQueryParam('/dashboard'), { replace: true });
    }
  }, [location.pathname, programsEnabled, selectedInstitution, navigate, addQueryParam]);

  useEffect(() => {
    if (institutions.length === 1) {
      searchParams.set(INSTITUTION_QUERY_ID, institutions[0].id);
      navigate({ search: searchParams.toString() });

      dispatch(updateSelectedInstitution(institutions[0]));
    }
  }, [institutions, dispatch]); // eslint-disable-line react-hooks/exhaustive-deps

  const routes = [
    { path: '/dashboard', component: DashboardPage },
    { path: '/students', component: StudentsPage },
    { path: '/students/bulk-registration', component: BulkRegistrationPage },
    { path: '/students/:studentEmail', component: StudentDetailPage },
    { path: '/instructors', component: InstructorsPage },
    { path: '/instructors/bulk-registration', component: BulkRegistrationPage },
    { path: '/instructors/:instructorUsername', component: InstructorsDetailPage },
    { path: '/courses', component: CoursesPage },
    { path: '/courses/:courseId', component: CoursesDetailPage },
    { path: '/courses/:courseId/:classId', component: ClassPage },
    { path: '/courses/:courseId/:classId/insights', component: ClassInsightsRoute },
    { path: '/licenses', component: LicensesPage },
    { path: '/licenses/:licenseId', component: LicensesDetailPage },
    { path: '/classes', component: ClassesPage },
    { path: '/manage-instructors/:courseId/:classId', component: ManageInstructors },
    ...(programsEnabled ? [
      { path: '/programs', component: ProgramsPage },
      { path: '/sessions', component: SessionsPage },
      { path: '/programs/:programId', component: ProgramDetailPage },
      { path: '/programs/:programId/courses', component: ProgramCoursesPage },
      { path: '/sessions/:sessionId', component: SessionRosterPage },
      { path: '/sessions/:sessionId/classes', component: SessionDetailPage },
      {
        path: '/sessions/:sessionId/:courseId/:classId',
        component: SessionClassPage,
      },
    ] : []),
  ];

  return (
    <>
      <CookiePolicyBanner policyText={{ en: cookieText }} />
      <Header />
      {bannerText && (
        <Banner variant="warning" iconWarning text={bannerText} />
      )}
      <div className="pageWrapper">
        <main className="d-flex">
          {isLoadingInstitutions && (
            <div className="w-100 h-100 d-flex justify-content-center align-items-center">
              <Spinner
                animation="border"
                className="mie-3"
                screenReaderText="loading"
              />
            </div>
          )}
          {!isLoadingInstitutions && !isAuthorizedUser && <UnauthorizedPage />}
          {!isLoadingInstitutions && isAuthorizedUser > 0 && (
            <>
              <Sidebar />
              <Container className="px-0 container-pages">
                <Container className="px-5">
                  {institutions.length > 1 && (<InstitutionSelector />)}
                </Container>
                <Routes>
                  <Route
                    path="/"
                    element={<Navigate to={addQueryParam('/dashboard')} replace />}
                  />
                  {routes.map(({ path, component: Component }) => (
                    <Route
                      key={path}
                      path={path}
                      element={(
                        <ActiveTabUpdater path={path}>
                          <Component />
                        </ActiveTabUpdater>
                      )}
                    />
                  ))}
                </Routes>
              </Container>
            </>
          )}
        </main>
        <Footer />
      </div>
    </>
  );
};

export default Main;

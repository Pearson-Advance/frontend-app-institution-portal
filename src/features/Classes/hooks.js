import { useEffect, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { matchPath, useLocation } from 'react-router-dom';
import { getConfig } from '@edx/frontend-platform';

import { setAssignStaffRole } from 'helpers';
import { resetClassesFilters } from 'features/Classes/data/slice';
import { downloadGradebookCsv } from 'features/Classes/data/thunks';

const openInNewTab = (url) => window.open(url, '_blank', 'noopener,noreferrer');

/**
 * Shared handlers for the class-level shortcuts (class content, gradebook,
 * gradebook download and CCX schedule) used across the class action menus.
 *
 * @param {string} classId - Decoded class (CCX) id.
 * @param {Function} showToast - Callback used to give feedback to the user.
 */
export const useClassActions = (classId, showToast = () => {}) => {
  const dispatch = useDispatch();
  const [isDownloadingGradebook, setIsDownloadingGradebook] = useState(false);
  const isDownloadingGradebookRef = useRef(false);

  const handleViewClassContent = () => setAssignStaffRole(
    `${getConfig().LEARNING_MICROFRONTEND_URL}/course/${classId}/home`,
    classId,
  );

  const handleGradebook = () => {
    const gradebookUrl = getConfig().GRADEBOOK_MICROFRONTEND_URL || getConfig().LMS_BASE_URL;
    openInNewTab(`${gradebookUrl}/gradebook/${classId}`);
  };

  const handleSchedule = () => {
    openInNewTab(`${getConfig().LMS_BASE_URL}/courses/${classId}/ccx_coach`);
  };

  const handleDownloadGradebook = async () => {
    if (isDownloadingGradebookRef.current) { return; }

    isDownloadingGradebookRef.current = true;
    setIsDownloadingGradebook(true);

    try {
      await dispatch(downloadGradebookCsv(classId, showToast));
    } finally {
      isDownloadingGradebookRef.current = false;
      setIsDownloadingGradebook(false);
    }
  };

  return {
    handleViewClassContent,
    handleGradebook,
    handleSchedule,
    handleDownloadGradebook,
    isDownloadingGradebook,
  };
};

/**
 * Routes that make up the "Classes" experience: the classes list and every
 * page reached while acting on a specific class. The persisted search context
 * is preserved while the user navigates between these routes.
 */
const CLASSES_CONTEXT_ROUTES = [
  '/classes',
  '/courses/:courseId/:classId',
  '/manage-instructors/:courseId/:classId',
];

const isClassesContextPath = (pathname) => CLASSES_CONTEXT_ROUTES.some(
  (route) => matchPath(route, pathname),
);

/**
 * Clears the persisted Classes filters when the user leaves the Classes
 * experience for a different section, keeping them intact while acting on a
 * class (e.g. assigning an instructor or enrolling a student).
 */
export const useResetClassesFiltersOnLeave = () => {
  const dispatch = useDispatch();
  const { pathname } = useLocation();
  const wasInClassesContext = useRef(false);

  useEffect(() => {
    const inClassesContext = isClassesContextPath(pathname);

    if (wasInClassesContext.current && !inClassesContext) {
      dispatch(resetClassesFilters());
    }

    wasInClassesContext.current = inClassesContext;
  }, [pathname, dispatch]);
};

export default useResetClassesFiltersOnLeave;

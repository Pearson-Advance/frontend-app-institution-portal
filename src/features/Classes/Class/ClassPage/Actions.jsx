import React, { useState, useRef } from 'react';
import PropTypes from 'prop-types';
import { Button } from 'react-paragon-topaz';
import { useParams, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  Icon,
  Dropdown,
  useToggle,
  IconButton,
  Toast,
} from '@openedx/paragon';
import { MoreVert } from '@openedx/paragon/icons';
import { logError } from '@edx/frontend-platform/logging';

import {
  useClassInsightsAccess,
  useInstitutionIdQueryParam,
  useToast,
} from 'hooks';
import { RequestStatus, modalDeleteText } from 'features/constants';

import AddClass from 'features/Courses/AddClass';
import DeleteModal from 'features/Common/DeleteModal';
import EnrollStudent from 'features/Classes/EnrollStudent';

import { resetClassState } from 'features/Courses/data/slice';
import { deleteClass, toggleClassVisibility } from 'features/Courses/data/thunks';
import { fetchLabSummaryLink } from 'features/Classes/data/thunks';
import { classesApi, useGetClassesByCourseQuery } from 'features/Classes/data/classesApi';
import { useClassActions } from 'features/Classes/hooks';

const initialDeletionClassState = {
  isModalOpen: false,
  isRequestComplete: false,
};

const Actions = ({ previousPage, variant }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { courseId, classId } = useParams();
  const courseIdDecoded = decodeURIComponent(courseId);
  const classIdDecoded = decodeURIComponent(classId);
  const isSessionVariant = variant === 'session';
  const deletionState = useSelector((state) => state.courses.newClass.status);
  const selectedInstitution = useSelector((state) => state.main.selectedInstitution);
  const {
    isVisible,
    message,
    showToast,
    hideToast,
  } = useToast();
  const {
    handleViewClassContent,
    handleGradebook,
    handleSchedule,
    handleDownloadGradebook,
    isDownloadingGradebook,
  } = useClassActions(classIdDecoded, showToast);

  const [deletionClassState, setDeletionState] = useState(initialDeletionClassState);
  const [isTogglingVisibility, setIsTogglingVisibility] = useState(false);
  const isTogglingVisibilityRef = useRef(false);

  const { data: classes = [] } = useGetClassesByCourseQuery(
    { institutionId: selectedInstitution.id, courseId: courseIdDecoded },
    { skip: !selectedInstitution.id },
  );

  const [classInfo] = classes.filter(
    (classElement) => classElement.classId === classIdDecoded,
  );

  // Classes that belong to a session (offering run) are enrolled through the session.
  const canEnrollStudents = !isSessionVariant && !classInfo?.offeringRunId;

  const [isOpenEditModal, openEditModal, closeEditModal] = useToggle(false);
  const [isEnrollModalOpen, setIsEnrollModalOpen] = useState(false);

  let instructorText = 'Assign instructor';

  if (classInfo?.instructors?.length > 1) {
    instructorText = 'Manage instructors';
  } else if (classInfo?.instructors?.length === 1) {
    instructorText = 'Manage instructor';
  }

  const addQueryParam = useInstitutionIdQueryParam();
  const { hasAccess: hasClassInsightsAccess } = useClassInsightsAccess();

  const handleClassInsights = () => {
    navigate(addQueryParam(
      `/courses/${encodeURIComponent(courseIdDecoded)}/${encodeURIComponent(classIdDecoded)}/insights`,
    ));
  };

  const handleEnrollStudentModal = () => setIsEnrollModalOpen(!isEnrollModalOpen);

  const handleManageButton = () => {
    navigate(addQueryParam(`/manage-instructors/${courseId}/${classId}?previous=${previousPage}`));
  };

  const handleResetDeletion = () => {
    setDeletionState(initialDeletionClassState);
    dispatch(resetClassState());
  };

  const handleOpenDeleteModal = () => {
    dispatch(resetClassState());
    setDeletionState({ isModalOpen: true, isRequestComplete: false });
  };

  const handleDeleteClass = async () => {
    try {
      const result = await dispatch(deleteClass(classIdDecoded));

      setDeletionState({
        isModalOpen: false,
        isRequestComplete: true,
      });

      if (result && result.success) {
        navigate('/classes');
      } else if (result && !result.success) {
        showToast(result.message);
      }
    } catch (error) {
      logError(error);
    } finally {
      setDeletionState((prevState) => ({
        ...prevState,
        isRequestComplete: true,
      }));
    }
  };

  const handleLabSummary = () => {
    dispatch(fetchLabSummaryLink(classIdDecoded, classInfo.labSummaryTag, (dashboardMessage) => {
      showToast(dashboardMessage);
    }));
  };

  const finalCall = () => {
    dispatch(classesApi.util.invalidateTags(['Classes']));
  };

  const handleToggleVisibility = async () => {
    if (isTogglingVisibilityRef.current) { return; }

    isTogglingVisibilityRef.current = true;
    setIsTogglingVisibility(true);

    try {
      const { message: toggleMessage } = await dispatch(toggleClassVisibility(classIdDecoded, !classInfo?.hidden));
      showToast(toggleMessage);
      finalCall();
    } finally {
      isTogglingVisibilityRef.current = false;
      setIsTogglingVisibility(false);
    }
  };

  return (
    <>
      <Toast
        onClose={hideToast}
        show={isVisible}
        className="toast-message"
        data-testid="toast-message"
      >
        {message}
      </Toast>
      {hasClassInsightsAccess && (
      <Button
        onClick={handleClassInsights}
        variant="outline-primary"
        className="text-decoration-none mr-3"
      >
        Class Insights
      </Button>
      )}
      {canEnrollStudents && (
      <Button
        onClick={handleEnrollStudentModal}
        className="text-decoration-none text-white button-view-class mr-3"
      >
        Invite students to enroll
      </Button>
      )}
      <Dropdown className="dropdowntpz">
        <Dropdown.Toggle
          id="dropdown-toggle-with-iconbutton"
          as={IconButton}
          src={MoreVert}
          iconAs={Icon}
          variant="primary"
          data-testid="droprown-action"
          alt="menu for actions"
        />
        <Dropdown.Menu>
          <Dropdown.Item onClick={handleViewClassContent}>
            <i className="fa-solid fa-arrow-up-right-from-square mr-2 mb-1" />
            Class content
          </Dropdown.Item>
          <Dropdown.Item onClick={handleManageButton}>
            <i className="fa-regular fa-chalkboard-user mr-2 mb-1" />
            {instructorText}
          </Dropdown.Item>
          <Dropdown.Item onClick={openEditModal}>
            <i className="fa-regular fa-pencil mr-2 mb-1" />
            Edit class
          </Dropdown.Item>
          <Dropdown.Item onClick={handleGradebook}>
            <i className="fa-regular fa-book mr-2 mb-1" />
            Gradebook
          </Dropdown.Item>
          <Dropdown.Item
            onClick={handleDownloadGradebook}
            disabled={isDownloadingGradebook}
            data-testid="download-gradebook-action"
          >
            <i className="fa-regular fa-download mr-2 mb-1" />
            {isDownloadingGradebook ? 'Downloading gradebook…' : 'Download gradebook'}
          </Dropdown.Item>
          <Dropdown.Item onClick={handleSchedule}>
            <i className="fa-regular fa-calendar mr-2 mb-1" />
            Schedule
          </Dropdown.Item>
          {classInfo?.labSummaryTag && (
            <Dropdown.Item onClick={handleLabSummary}>
              <i className="fa-regular fa-rectangle-list mr-2" />
              Lab Dashboard
            </Dropdown.Item>
          )}
          {!isSessionVariant && (
          <Dropdown.Item
            onClick={handleToggleVisibility}
            disabled={isTogglingVisibility}
            data-testid="toggle-visibility-action"
          >
            <i className={`fa-regular ${classInfo?.hidden ? 'fa-eye' : 'fa-eye-slash'} mr-2 mb-1`} />
            {classInfo?.hidden ? 'Show class' : 'Hide class'}
          </Dropdown.Item>
          )}
          {!isSessionVariant && (
          <Dropdown.Item onClick={handleOpenDeleteModal} className="text-danger">
            <i className="fa-regular fa-trash mr-2 mb-1" />
            Delete class
          </Dropdown.Item>
          )}
        </Dropdown.Menu>
      </Dropdown>
      <AddClass
        isOpen={isOpenEditModal}
        onClose={closeEditModal}
        courseInfo={{
          masterCourseName: classInfo?.masterCourseName,
          classId: classInfo?.classId,
          className: classInfo?.className,
          startDate: classInfo?.startDate,
          endDate: classInfo?.endDate,
          minStudents: classInfo?.minStudentsAllowed,
          maxStudents: classInfo?.maxStudents,
        }}
        isEditing
        finalCall={finalCall}
      />
      <DeleteModal
        isLoading={deletionState === RequestStatus.LOADING}
        isOpen={deletionClassState.isModalOpen}
        onClose={handleResetDeletion}
        handleDelete={() => { handleDeleteClass(classId); }}
        title={modalDeleteText.title}
        textModal={modalDeleteText.body}
      />
      {canEnrollStudents && (
        <EnrollStudent isOpen={isEnrollModalOpen} onClose={handleEnrollStudentModal} />
      )}
    </>
  );
};

Actions.propTypes = {
  previousPage: PropTypes.string,
  variant: PropTypes.oneOf(['course', 'session']),
};

Actions.defaultProps = {
  previousPage: 'courses',
  variant: 'course',
};

export default Actions;

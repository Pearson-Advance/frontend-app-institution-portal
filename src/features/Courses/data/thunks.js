import { logError } from '@edx/frontend-platform/logging';
import { camelCaseObject } from '@edx/frontend-platform';
import { sortAlphabetically } from 'react-paragon-topaz';

import {
  fetchCoursesDataRequest,
  fetchCoursesDataSuccess,
  fetchCoursesDataFailed,
  updateCoursesOptions,
  newClassRequest,
  newClassSuccess,
  newClassFailed,
  updateNotificationMsg,
} from 'features/Courses/data/slice';
import { getCoursesByInstitution } from 'features/Common/data/api';
import { initialPage } from 'features/constants';
import { handleNewClass, handleEditClass, handleDeleteClass } from 'features/Courses/data/api';
import { assignInstructors } from 'features/Instructors/data';

function fetchCoursesData(id, currentPage, filtersData) {
  return async (dispatch) => {
    dispatch(fetchCoursesDataRequest());

    try {
      const response = camelCaseObject(await getCoursesByInstitution(id, true, currentPage, filtersData));
      const sortedCourses = sortAlphabetically(response.data.results);

      const courses = {
        ...response.data,
        results: sortedCourses,
      };

      dispatch(fetchCoursesDataSuccess(courses));
    } catch (error) {
      dispatch(fetchCoursesDataFailed());
      logError(error);
    }
  };
}

function fetchCoursesOptionsData(institutionId, limit = false, page = initialPage, params = {}) {
  return async (dispatch) => {
    dispatch(fetchCoursesDataRequest);

    try {
      const response = camelCaseObject(await getCoursesByInstitution(institutionId, limit, page, params));
      const sortedResponse = sortAlphabetically(response.data);

      dispatch(updateCoursesOptions(sortedResponse));
    } catch (error) {
      dispatch(fetchCoursesDataFailed());
      logError(error);
    }
  };
}

function addClass(classData, instructorData) {
  return async (dispatch) => {
    dispatch(newClassRequest());
    try {
      const response = await handleNewClass(classData);
      dispatch(newClassSuccess(response.data));
      if (Array.from(instructorData.keys()).length > 0) {
        instructorData.append('class_id', response.data.class_id);
        await dispatch(assignInstructors(instructorData));
      }
      dispatch(updateNotificationMsg(`${response.data.name} has been added successfully!`));
      return response;
    } catch (error) {
      dispatch(newClassFailed());
      logError(error);
      return dispatch(updateNotificationMsg(error?.response?.data?.detail));
    }
  };
}

function editClass(classData) {
  return async (dispatch) => {
    dispatch(newClassRequest());
    try {
      const response = await handleEditClass(classData);
      dispatch(newClassSuccess(response.data));
      dispatch(updateNotificationMsg('Class updated successfully'));
    } catch (error) {
      dispatch(newClassFailed());
      logError(error);
      dispatch(updateNotificationMsg('Class could not be updated'));
    }
  };
}

function toggleClassVisibility(classId, hidden) {
  return async (dispatch) => {
    dispatch(newClassRequest());
    try {
      const formData = new FormData();
      formData.append('class_id', classId);
      formData.append('hidden', hidden);
      const response = await handleEditClass(formData);
      dispatch(newClassSuccess(response.data));
      const message = hidden ? 'Class hidden successfully' : 'Class visible successfully';
      dispatch(updateNotificationMsg(message));
      return { success: true, message };
    } catch (error) {
      dispatch(newClassFailed());
      logError(error);
      let message = 'Class visibility could not be updated';

      // 409: the class belongs to a session (offering run), so the backend explains
      // in `hidden` that its visibility has to be changed through the session.
      const hiddenError = error?.response?.data?.hidden;
      if (error?.response?.status === 409 && hiddenError) {
        message = Array.isArray(hiddenError) ? hiddenError.join(' ') : String(hiddenError);
      }

      dispatch(updateNotificationMsg(message));
      return { success: false, message };
    }
  };
}

function deleteClass(classId) {
  return async (dispatch) => {
    dispatch(newClassRequest());
    try {
      const response = await handleDeleteClass(classId);
      dispatch(newClassSuccess(response.data));
      dispatch(updateNotificationMsg('Class Deleted successfully'));
      return { success: true, data: response.data };
    } catch (error) {
      dispatch(newClassFailed());
      logError(error);
      let errorMessage = 'Class could not be deleted';

      if (error?.response?.status === 409 && error?.response?.data) {
        const { data } = error.response;
        const mainMsg = Array.isArray(data.class_id)
          ? data.class_id.join(' ')
          : data.class_id || 'Cannot delete the class due to active student labs.';

        const studentsList = data.students_with_active_labs || [];

        if (studentsList.length > 0) {
          const studentDetails = studentsList
            ? studentsList.map(s => `• ${s.full_name} (${s.email})`).join('\n')
            : '';
          errorMessage = `${mainMsg}\n\n${studentDetails}`;
        } else {
          errorMessage = mainMsg;
        }
      } else if (error?.response?.data?.detail) {
        errorMessage = error.response.data.detail;
      }

      dispatch(updateNotificationMsg(errorMessage));

      return { success: false, message: errorMessage, errorData: error?.response?.data };
    }
  };
}

export {
  deleteClass,
  fetchCoursesData,
  fetchCoursesOptionsData,
  addClass,
  editClass,
  toggleClassVisibility,
};

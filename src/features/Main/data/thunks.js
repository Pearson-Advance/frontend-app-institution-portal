import { logError } from '@edx/frontend-platform/logging';
import { camelCaseObject } from '@edx/frontend-platform';
import { sortAlphabetically } from 'react-paragon-topaz';
import { getInstitutionName } from 'features/Main/data/api';
import { getSupersetAnalyticsStatus } from 'features/Classes/data/api';
import {
  fetchInstitutionDataRequest,
  fetchInstitutionDataSuccess,
  fetchInstitutionDataFailed,
  fetchAnalyticsStatusRequest,
  fetchAnalyticsStatusSuccess,
  fetchAnalyticsStatusFailed,
} from 'features/Main/data/slice';

function fetchInstitutionData() {
  return async (dispatch) => {
    dispatch(fetchInstitutionDataRequest());
    try {
      const { data } = camelCaseObject(await getInstitutionName());
      const sortedData = sortAlphabetically(data, 'name');
      dispatch(fetchInstitutionDataSuccess(sortedData));
    } catch (error) {
      dispatch(fetchInstitutionDataFailed());
      logError(error);
    }
  };
}

function fetchAnalyticsStatus() {
  return async (dispatch) => {
    dispatch(fetchAnalyticsStatusRequest());
    try {
      const { data } = camelCaseObject(await getSupersetAnalyticsStatus());
      dispatch(fetchAnalyticsStatusSuccess(data));
    } catch (error) {
      dispatch(fetchAnalyticsStatusFailed());
      logError(error);
    }
  };
}

export {
  fetchAnalyticsStatus,
  fetchInstitutionData,
};

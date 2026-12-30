/* eslint-disable no-param-reassign */
import { createSlice } from '@reduxjs/toolkit';
import { RequestStatus, initialStateService } from 'features/constants';

const initialState = {
  institution: {
    ...initialStateService,
  },
  analyticsStatus: {
    classInsightsEnabled: false,
    status: RequestStatus.INITIAL,
  },
  activeTab: 'dashboard',
  selectedInstitution: {},
};

export const mainSlice = createSlice({
  name: 'main',
  initialState,
  reducers: {
    fetchInstitutionDataRequest: (state) => {
      state.institution.status = RequestStatus.LOADING;
    },
    fetchInstitutionDataSuccess: (state, { payload }) => {
      state.institution.status = RequestStatus.SUCCESS;
      state.institution.data = payload;
    },
    fetchInstitutionDataFailed: (state) => {
      state.institution.status = RequestStatus.ERROR;
    },
    fetchAnalyticsStatusRequest: (state) => {
      state.analyticsStatus.status = RequestStatus.LOADING;
    },
    fetchAnalyticsStatusSuccess: (state, { payload }) => {
      state.analyticsStatus.status = RequestStatus.SUCCESS;
      state.analyticsStatus.classInsightsEnabled = Boolean(payload?.classInsightsEnabled);
    },
    fetchAnalyticsStatusFailed: (state) => {
      state.analyticsStatus.status = RequestStatus.ERROR;
      state.analyticsStatus.classInsightsEnabled = false;
    },
    updateActiveTab: (state, { payload }) => {
      state.activeTab = payload;
    },
    updateSelectedInstitution: (state, { payload }) => {
      state.selectedInstitution = payload;
    },
  },
});

export const {
  fetchInstitutionDataRequest,
  fetchInstitutionDataSuccess,
  fetchInstitutionDataFailed,
  fetchAnalyticsStatusRequest,
  fetchAnalyticsStatusSuccess,
  fetchAnalyticsStatusFailed,
  updateActiveTab,
  updateSelectedInstitution,
} = mainSlice.actions;

export const { reducer } = mainSlice;

import { createApi, fakeBaseQuery } from '@reduxjs/toolkit/query/react';
import { camelCaseObject } from '@edx/frontend-platform';

import {
  handleNewSession,
  handleUpdateSession,
  handleDeleteSession,
  retrySessionCreation,
  enrollStudentToSession,
  retryRunEnrollment,
  unenrollRunEnrollment,
  getFailedRunEnrollments,
  getSessionEnrollments,
  getSessionsByOffering,
  getSessionDetail,
  getSessionClasses,
  getAllSessions,
} from 'features/Sessions/data/api';
import { studentsApi } from 'features/Students/data/studentsApi';
import { programsApi } from 'features/Programs/data/programsApi';
import { initialPage } from 'features/constants';

// 409 code returned when a learner launched a lab in a class: nothing changed on the backend.
export const UNENROLL_CONFLICT_CODE = 'unenroll_offering_run_conflict';
// 409 code returned when a class was blocked mid-way: the partial unenrollment is saved.
export const UNENROLL_INCOMPLETE_CODE = 'unenroll_offering_run_incomplete';

// Session changes affect program data in another API slice (e.g. the sessions count
// in the program detail card and the programs list), so it is refreshed on success.
const PROGRAM_TAGS = ['ProgramDetail', 'Programs'];

const invalidateProgramData = async (dispatch, queryFulfilled) => {
  try {
    await queryFulfilled;
    dispatch(programsApi.util.invalidateTags(PROGRAM_TAGS));
  } catch {
    // Mutation failed; nothing to invalidate.
  }
};

export const sessionsApi = createApi({
  reducerPath: 'sessionsApi',
  baseQuery: fakeBaseQuery(),
  tagTypes: [
    'Sessions', 'SessionsOptions', 'SessionDetail', 'SessionClasses', 'FailedRunEnrollments',
    'SessionEnrollments',
  ],
  endpoints: (builder) => ({
    getSessionsList: builder.query({
      async queryFn({ institutionId, page = initialPage, params = {} }) {
        try {
          const response = camelCaseObject(
            await getAllSessions(institutionId, page, params),
          );

          return {
            data: {
              ...response.data,
              results: response.data.results || [],
            },
          };
        } catch (error) {
          return {
            error: {
              status: error?.response?.status,
              message: error?.message,
            },
          };
        }
      },
      providesTags: ['Sessions'],
    }),
    getSessionsByOffering: builder.query({
      async queryFn({
        institutionId, offeringId, page = initialPage, params = {},
      }) {
        try {
          const response = camelCaseObject(
            await getSessionsByOffering(institutionId, offeringId, page, params),
          );

          return {
            data: {
              ...response.data,
              results: response.data.results || [],
            },
          };
        } catch (error) {
          return {
            error: {
              status: error?.response?.status,
              message: error?.message,
            },
          };
        }
      },
      providesTags: ['Sessions'],
    }),
    getSessionDetail: builder.query({
      async queryFn({ institutionId, sessionId, params = {} }) {
        try {
          const response = camelCaseObject(
            await getSessionDetail(institutionId, sessionId, params),
          );

          return {
            data: response.data,
          };
        } catch (error) {
          return {
            error: {
              status: error?.response?.status,
              message: error?.message,
            },
          };
        }
      },
      providesTags: ['SessionDetail'],
    }),
    getSessionClasses: builder.query({
      async queryFn({ institutionId, sessionId, params = {} }) {
        try {
          const response = camelCaseObject(
            await getSessionClasses(institutionId, sessionId, params),
          );
          const results = Array.isArray(response.data) ? response.data : response.data?.results || [];

          return { data: { results, count: results.length } };
        } catch (error) {
          return {
            error: {
              status: error?.response?.status,
              message: error?.message,
            },
          };
        }
      },
      providesTags: ['SessionClasses'],
    }),
    getFailedRunEnrollments: builder.query({
      async queryFn({ offeringRunId }) {
        try {
          const response = camelCaseObject(await getFailedRunEnrollments(offeringRunId));
          const results = Array.isArray(response.data) ? response.data : response.data?.results || [];

          return { data: { results, count: results.length } };
        } catch (error) {
          return {
            error: {
              status: error?.response?.status,
              message: error?.message,
            },
          };
        }
      },
      providesTags: ['FailedRunEnrollments'],
    }),
    getSessionEnrollments: builder.query({
      async queryFn({ offeringRunId, page = initialPage, params = {} }) {
        try {
          const response = camelCaseObject(
            await getSessionEnrollments(offeringRunId, page, params),
          );

          return {
            data: {
              ...response.data,
              results: response.data?.results || [],
            },
          };
        } catch (error) {
          return {
            error: {
              status: error?.response?.status,
              message: error?.message,
            },
          };
        }
      },
      providesTags: ['SessionEnrollments'],
    }),
    addSession: builder.mutation({
      async queryFn(body) {
        try {
          const response = await handleNewSession(body);
          return { data: response.data };
        } catch (error) {
          return {
            error: {
              status: error?.response?.status,
              data: error?.response?.data,
              message: error?.message,
            },
          };
        }
      },
      async onQueryStarted(_body, { dispatch, queryFulfilled }) {
        await invalidateProgramData(dispatch, queryFulfilled);
      },
      invalidatesTags: ['Sessions', 'SessionsOptions'],
    }),
    updateSession: builder.mutation({
      async queryFn({ sessionId, data }) {
        try {
          const response = await handleUpdateSession(sessionId, data);
          return { data: response.data };
        } catch (error) {
          return {
            error: {
              status: error?.response?.status,
              data: error?.response?.data,
              message: error?.message,
            },
          };
        }
      },
      async onQueryStarted(_args, { dispatch, queryFulfilled }) {
        await invalidateProgramData(dispatch, queryFulfilled);
      },
      invalidatesTags: ['Sessions', 'SessionDetail', 'SessionsOptions', 'SessionClasses'],
    }),
    deleteSession: builder.mutation({
      async queryFn(sessionId) {
        try {
          const response = await handleDeleteSession(sessionId);
          return { data: response.data };
        } catch (error) {
          return {
            error: {
              status: error?.response?.status,
              data: error?.response?.data,
              message: error?.message,
            },
          };
        }
      },
      async onQueryStarted(_sessionId, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
          // Deleting a session unenrolls its learners.
          dispatch(studentsApi.util.invalidateTags(['StudentsClass']));
          dispatch(programsApi.util.invalidateTags(PROGRAM_TAGS));
        } catch {
          // Mutation failed; nothing to invalidate.
        }
      },
      invalidatesTags: ['Sessions', 'SessionDetail', 'SessionsOptions'],
    }),
    retrySession: builder.mutation({
      async queryFn(sessionId) {
        try {
          const response = await retrySessionCreation(sessionId);
          return { data: camelCaseObject(response.data) };
        } catch (error) {
          return {
            error: {
              status: error?.response?.status,
              data: error?.response?.data,
              message: error?.message,
            },
          };
        }
      },
      async onQueryStarted(_sessionId, { dispatch, queryFulfilled }) {
        await invalidateProgramData(dispatch, queryFulfilled);
      },
      // Also invalidated on error: a 400 (e.g. already active) means the cached status is stale.
      invalidatesTags: ['Sessions', 'SessionDetail', 'SessionsOptions', 'SessionClasses'],
    }),
    enrollStudentInSession: builder.mutation({
      async queryFn({ offeringRunId, data }) {
        try {
          const response = await enrollStudentToSession(offeringRunId, data);
          return { data: response.data };
        } catch (error) {
          return {
            error: {
              status: error?.response?.status,
              data: error?.response?.data,
              message: error?.message,
            },
          };
        }
      },
      async onQueryStarted(_args, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
          dispatch(studentsApi.util.invalidateTags(['StudentsClass']));
          dispatch(programsApi.util.invalidateTags(PROGRAM_TAGS));
        } catch {
          // Mutation failed; nothing to invalidate.
        }
      },
      invalidatesTags: [
        'Sessions', 'SessionDetail', 'SessionsOptions', 'SessionClasses', 'FailedRunEnrollments',
        'SessionEnrollments',
      ],
    }),
    retryRunEnrollment: builder.mutation({
      async queryFn(runEnrollmentId) {
        try {
          const response = await retryRunEnrollment(runEnrollmentId);
          return { data: camelCaseObject(response.data) };
        } catch (error) {
          return {
            error: {
              status: error?.response?.status,
              data: error?.response?.data,
              message: error?.message,
            },
          };
        }
      },
      async onQueryStarted(_runEnrollmentId, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
          dispatch(studentsApi.util.invalidateTags(['StudentsClass']));
        } catch {
          // Mutation failed; nothing to invalidate.
        }
      },
      // Also invalidated on error: a 400 (e.g. already completed or unenrolled) means the
      // cached list of failed enrollments is stale.
      invalidatesTags: [
        'Sessions', 'SessionDetail', 'SessionClasses', 'FailedRunEnrollments', 'SessionEnrollments',
      ],
    }),
    unenrollRunEnrollment: builder.mutation({
      async queryFn(runEnrollmentId) {
        try {
          const response = await unenrollRunEnrollment(runEnrollmentId);
          return { data: camelCaseObject(response.data) };
        } catch (error) {
          // Error data is camelCased so the UI can read `classesWithLaunchedLabs`
          // (`classId`, `className`, `courseName`, `studentName`, `studentEmail`, `labType`)
          // and `runEnrollment` directly.
          return {
            error: {
              status: error?.response?.status,
              data: camelCaseObject(error?.response?.data),
              message: error?.message,
            },
          };
        }
      },
      async onQueryStarted(_runEnrollmentId, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
          dispatch(studentsApi.util.invalidateTags(['StudentsClass']));
        } catch ({ error }) {
          // A partial unenrollment is saved, so the learner's classes changed.
          if (error?.status === 409 && error?.data?.code === UNENROLL_INCOMPLETE_CODE) {
            dispatch(studentsApi.util.invalidateTags(['StudentsClass']));
          }
        }
      },
      // Also invalidated on error: a partial result (409 incomplete) is saved on the backend.
      invalidatesTags: [
        'Sessions', 'SessionDetail', 'SessionClasses', 'FailedRunEnrollments', 'SessionEnrollments',
      ],
    }),
  }),
});

export const {
  useGetSessionsListQuery,
  useGetSessionsByOfferingQuery,
  useAddSessionMutation,
  useUpdateSessionMutation,
  useDeleteSessionMutation,
  useRetrySessionMutation,
  useEnrollStudentInSessionMutation,
  useRetryRunEnrollmentMutation,
  useUnenrollRunEnrollmentMutation,
  useGetSessionDetailQuery,
  useGetSessionClassesQuery,
  useGetFailedRunEnrollmentsQuery,
  useGetSessionEnrollmentsQuery,
} = sessionsApi;

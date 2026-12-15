import { createApi, fakeBaseQuery } from '@reduxjs/toolkit/query/react';
import { camelCaseObject } from '@edx/frontend-platform';
import { getPrograms, getProgramDetail } from 'features/Programs/data/api';
import { initialPage } from 'features/constants';

export const programsApi = createApi({
  reducerPath: 'programsApi',
  baseQuery: fakeBaseQuery(),
  tagTypes: ['Programs', 'ProgramDetail'],
  endpoints: (builder) => ({
    getProgramsList: builder.query({
      async queryFn({
        institutionId, page = initialPage, params = {},
      }) {
        try {
          const response = camelCaseObject(
            await getPrograms(institutionId, page, params),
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
      providesTags: ['Programs'],
    }),

    getProgramDetail: builder.query({
      async queryFn({ programId, institutionId }) {
        try {
          const response = camelCaseObject(
            await getProgramDetail(programId, institutionId),
          );
          const courses = [...(response.data?.courses || [])]
            .sort((a, b) => (a.sequence ?? Infinity) - (b.sequence ?? Infinity));

          return { data: { ...response.data, courses } };
        } catch (error) {
          return {
            error: {
              status: error?.response?.status,
              message: error?.message,
            },
          };
        }
      },
      providesTags: ['ProgramDetail'],
    }),
  }),
});

export const {
  useGetProgramsListQuery,
  useGetProgramDetailQuery,
} = programsApi;

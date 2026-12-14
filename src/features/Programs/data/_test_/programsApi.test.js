import { configureStore } from '@reduxjs/toolkit';

import { programsApi } from 'features/Programs/data/programsApi';
import { getProgramDetail } from 'features/Programs/data/api';

jest.mock('features/Programs/data/api', () => ({
  ...jest.requireActual('features/Programs/data/api'),
  getProgramDetail: jest.fn(),
}));

const setupStore = () => configureStore({
  reducer: { [programsApi.reducerPath]: programsApi.reducer },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(programsApi.middleware),
});

describe('programsApi getProgramDetail', () => {
  const fetchDetail = (store) => store.dispatch(
    programsApi.endpoints.getProgramDetail.initiate({ programId: '7', institutionId: 'inst-1' }),
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('camelCases the offering and sorts its courses by sequence', async () => {
    getProgramDetail.mockResolvedValue({
      data: {
        id: 7,
        name: 'AI Program',
        runs_count: 3,
        students_enrolled: 5,
        courses: [
          {
            id: 2, course_id: 'course-b', course_name: 'B', sequence: 2,
          },
          { id: 3, course_id: 'course-c', course_name: 'C' },
          {
            id: 1, course_id: 'course-a', course_name: 'A', sequence: 1,
          },
        ],
      },
    });

    const result = await fetchDetail(setupStore());

    expect(getProgramDetail).toHaveBeenCalledWith('7', 'inst-1');
    expect(result.data.runsCount).toBe(3);
    expect(result.data.studentsEnrolled).toBe(5);
    expect(result.data.courses.map((course) => course.courseId)).toEqual(['course-a', 'course-b', 'course-c']);
  });

  test('preserves a zero enrollment count', async () => {
    getProgramDetail.mockResolvedValue({
      data: { id: 7, name: 'AI Program', students_enrolled: 0 },
    });

    const result = await fetchDetail(setupStore());

    expect(result.data.studentsEnrolled).toBe(0);
  });

  test('returns an empty course list when the offering has no courses', async () => {
    getProgramDetail.mockResolvedValue({ data: { id: 7, name: 'AI Program' } });

    const result = await fetchDetail(setupStore());

    expect(result.data.courses).toEqual([]);
  });

  test('returns the status and message on error', async () => {
    getProgramDetail.mockRejectedValue({ message: 'Not found', response: { status: 404 } });

    const result = await fetchDetail(setupStore());

    expect(result.error).toEqual({ status: 404, message: 'Not found' });
  });
});

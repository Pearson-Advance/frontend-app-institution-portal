/* eslint-disable react/prop-types */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { useParams, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { getConfig } from '@edx/frontend-platform';

import { useGetProgramDetailQuery } from 'features/Programs/data/programsApi';
import { useInstitutionIdQueryParam } from 'hooks';

import ProgramCoursesPage from 'features/Programs/ProgramCoursesPage';

jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useParams: jest.fn(),
  useNavigate: jest.fn(),
}));

jest.mock('react-redux', () => ({
  useSelector: jest.fn(),
}));

jest.mock('@edx/frontend-platform', () => ({
  getConfig: jest.fn(),
}));

jest.mock('hooks', () => ({
  useInstitutionIdQueryParam: jest.fn(),
}));

jest.mock('features/Programs/data/programsApi', () => ({
  useGetProgramDetailQuery: jest.fn(),
}));

jest.mock('features/Main/LinkWithQuery', () => ({
  __esModule: true,
  default: ({ to, children, className }) => (
    <a href={to} className={className} data-testid="link-with-query">
      {children}
    </a>
  ),
}));

jest.mock('features/Programs/ProgramCoursesTable', () => ({
  __esModule: true,
  default: ({
    isLoading, count, data, showMetrics,
  }) => (
    <div data-testid="program-courses-table">
      <span>Loading: {isLoading ? 'true' : 'false'}</span>
      <span>Count: {count}</span>
      <span>Items: {data.map((course) => course.courseId).join(',')}</span>
      <span>Metrics: {showMetrics ? 'true' : 'false'}</span>
    </div>
  ),
}));

describe('ProgramCoursesPage', () => {
  const mockNavigate = jest.fn();
  const mockAddQueryParam = jest.fn((path) => `${path}?institution_id=inst-1`);

  const mockProgramInfo = {
    id: 7,
    name: 'Artificial Intelligence Certificate',
    description: 'Learn AI from scratch',
    coursesCount: 2,
    runsCount: 4,
    courses: [
      {
        id: 1, courseId: 'course-1', courseName: 'Machine Learning 101', sequence: 1,
      },
      {
        id: 2, courseId: 'course-2', courseName: 'Deep Learning Basics', sequence: 2,
      },
    ],
  };

  const mockDetailQuery = (overrides = {}) => useGetProgramDetailQuery.mockReturnValue({
    data: mockProgramInfo,
    isLoading: false,
    isError: false,
    error: undefined,
    ...overrides,
  });

  beforeEach(() => {
    jest.clearAllMocks();

    getConfig.mockReturnValue({});
    useNavigate.mockReturnValue(mockNavigate);
    useParams.mockReturnValue({ programId: encodeURIComponent('7') });
    useInstitutionIdQueryParam.mockReturnValue(mockAddQueryParam);
    useSelector.mockReturnValue({ id: 'inst-1' });
    mockDetailQuery();
  });

  test('loads the courses from a single program detail request', () => {
    render(<ProgramCoursesPage />);

    expect(useGetProgramDetailQuery).toHaveBeenCalledWith(
      { programId: '7', institutionId: 'inst-1' },
      { skip: false },
    );
    expect(screen.getByText('Count: 2')).toBeInTheDocument();
    expect(screen.getByText('Items: course-1,course-2')).toBeInTheDocument();
    expect(screen.getByText('Loading: false')).toBeInTheDocument();
  });

  test('skips the request until an institution is selected', () => {
    useSelector.mockReturnValue(undefined);

    render(<ProgramCoursesPage />);

    expect(useGetProgramDetailQuery).toHaveBeenCalledWith(expect.anything(), { skip: true });
  });

  test('renders the program name, description and back link', () => {
    render(<ProgramCoursesPage />);

    expect(
      screen.getByRole('heading', { name: 'Program: Artificial Intelligence Certificate', level: 3 }),
    ).toBeInTheDocument();
    expect(screen.getByText('Learn AI from scratch')).toBeInTheDocument();
    expect(screen.getAllByTestId('link-with-query')[0]).toHaveAttribute('href', '/programs');
  });

  test('shows course and session counts while metrics are disabled', () => {
    render(<ProgramCoursesPage />);

    expect(screen.getByText('Courses')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText('Sessions')).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();
    expect(screen.queryByText('Purchased')).not.toBeInTheDocument();
    expect(screen.getByText('Metrics: false')).toBeInTheDocument();
  });

  test('shows the seat cards and metric columns when PSS_PROGRAM_COURSE_METRICS is enabled', () => {
    getConfig.mockReturnValue({ PSS_PROGRAM_COURSE_METRICS: true });
    mockDetailQuery({
      data: {
        ...mockProgramInfo,
        purchasedSeats: 150,
        consumedSeats: 90,
        studentsEnrolled: 85,
        remainingSeats: 60,
      },
    });

    render(<ProgramCoursesPage />);

    ['Purchased', 'Consumed', 'Enrolled', 'Remaining'].forEach((title) => {
      expect(screen.getByText(title)).toBeInTheDocument();
    });
    ['150', '90', '85', '60'].forEach((value) => {
      expect(screen.getByText(value)).toBeInTheDocument();
    });
    expect(screen.queryByText('Courses')).not.toBeInTheDocument();
    expect(screen.getByText('Metrics: true')).toBeInTheDocument();
  });

  test('passes the loading state to the table', () => {
    mockDetailQuery({ data: undefined, isLoading: true });

    render(<ProgramCoursesPage />);

    expect(screen.getByText('Loading: true')).toBeInTheDocument();
    expect(screen.getByText('Count: 0')).toBeInTheDocument();
  });

  test('shows a not available message when the program is not found', () => {
    mockDetailQuery({ data: undefined, isError: true, error: { status: 404 } });

    render(<ProgramCoursesPage />);

    expect(screen.getByText('This program is not available for the selected institution.')).toBeInTheDocument();
    expect(screen.getByText('Back to programs')).toHaveAttribute('href', '/programs');
    expect(screen.queryByTestId('program-courses-table')).not.toBeInTheDocument();
  });

  test('shows a generic error message for other errors', () => {
    mockDetailQuery({ data: undefined, isError: true, error: { status: 500 } });

    render(<ProgramCoursesPage />);

    expect(
      screen.getByText('The courses of this program could not be loaded. Please try again later.'),
    ).toBeInTheDocument();
  });

  test('redirects to /programs when the selected institution changes', () => {
    const { rerender } = render(<ProgramCoursesPage />);

    expect(mockNavigate).not.toHaveBeenCalled();

    useSelector.mockReturnValue({ id: 'inst-2' });
    rerender(<ProgramCoursesPage />);

    expect(mockNavigate).toHaveBeenCalledWith('/programs?institution_id=inst-1');
  });
});

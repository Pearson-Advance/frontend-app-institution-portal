/* eslint-disable react/prop-types */
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { getConfig } from '@edx/frontend-platform';

import { getColumns } from 'features/Programs/ProgramCoursesTable/columns';

jest.mock('@edx/frontend-platform', () => ({
  getConfig: jest.fn(),
}));

jest.mock('react-paragon-topaz', () => ({
  Badge: ({ children, variant, light }) => (
    <span data-testid="badge" data-variant={variant} data-light={String(light)}>
      {children}
    </span>
  ),
}));

jest.mock('features/Main/LinkWithQuery', () => ({
  __esModule: true,
  default: ({ to, children, className }) => (
    <a href={to} className={className} data-testid="course-name-link">
      {children}
    </a>
  ),
}));

describe('ProgramCoursesTable columns definition', () => {
  const mockLearningUrl = 'https://learning.example.com';

  beforeEach(() => {
    jest.clearAllMocks();
    getConfig.mockReturnValue({
      LEARNING_MICROFRONTEND_URL: mockLearningUrl,
    });
  });

  const getColumn = (accessor, showMetrics = true) => getColumns({ showMetrics })
    .find((col) => col.accessor === accessor);

  describe('Actions column', () => {
    const actionsCol = getColumn('actions');

    test('renders action dropdown button and contains "Course content" link with correct href and targets', () => {
      const row = {
        original: {
          courseId: 'course-v1:EdX+Demo+2026',
        },
      };

      render(actionsCol.Cell({ row }));

      const toggleButton = screen.getByTestId('dropdown-action');
      expect(toggleButton).toBeInTheDocument();

      fireEvent.click(toggleButton);

      const courseContentLink = screen.getByRole('link', { name: /course content/i });
      expect(courseContentLink).toBeInTheDocument();
      expect(courseContentLink).toHaveAttribute(
        'href',
        `${mockLearningUrl}/course/${encodeURIComponent('course-v1:EdX+Demo+2026')}/home`,
      );
      expect(courseContentLink).toHaveAttribute('target', '_blank');
      expect(courseContentLink).toHaveAttribute('rel', 'noopener noreferrer');
    });

    test('handles empty LEARNING_MICROFRONTEND_URL gracefully', () => {
      getConfig.mockReturnValue({});

      const row = {
        original: {
          courseId: 'course-fallback-id',
        },
      };

      render(actionsCol.Cell({ row }));

      fireEvent.click(screen.getByTestId('dropdown-action'));

      const courseContentLink = screen.getByRole('link', { name: /course content/i });
      expect(courseContentLink).toHaveAttribute(
        'href',
        '/course/course-fallback-id/home',
      );
    });
  });

  describe('Column set', () => {
    test('shows only Actions, Course Name and Sequence # in that order by default', () => {
      expect(getColumns().map((col) => col.accessor)).toEqual(['actions', 'courseName', 'sequence']);
    });

    test('adds the metric columns when showMetrics is enabled', () => {
      expect(getColumns({ showMetrics: true }).map((col) => col.accessor)).toEqual([
        'actions', 'courseName', 'sequence', 'sessionsCount', 'classesWithoutInstructor', 'studentsEnrolled',
      ]);
    });
  });

  describe('Sequence column', () => {
    test('uses "Sequence #" as the column header', () => {
      expect(getColumn('sequence', false).Header).toBe('Sequence #');
    });

    test('renders the course sequence, or "-" when missing', () => {
      const sequenceCol = getColumn('sequence', false);

      render(sequenceCol.Cell({ row: { original: { sequence: 2 } } }));
      expect(screen.getByText('2')).toBeInTheDocument();

      render(sequenceCol.Cell({ row: { original: {} } }));
      expect(screen.getByText('-')).toBeInTheDocument();
    });
  });

  describe('Course Name column', () => {
    const courseNameCol = getColumn('courseName', false);

    test('renders a link to course details with courseName', () => {
      const row = {
        original: {
          courseId: 'course-v1:Org+CS101+2026',
          courseName: 'Intro to Machine Learning',
        },
      };

      render(courseNameCol.Cell({ row }));

      const link = screen.getByTestId('course-name-link');
      expect(link).toHaveTextContent('Intro to Machine Learning');
      expect(link).toHaveAttribute('href', `/courses/${encodeURIComponent('course-v1:Org+CS101+2026')}`);
    });

    test('falls back to the course id when the course name is empty', () => {
      render(courseNameCol.Cell({ row: { original: { courseId: 'course-v1:Org+CS102+2026', courseName: '' } } }));

      expect(screen.getByTestId('course-name-link')).toHaveTextContent('course-v1:Org+CS102+2026');
    });
  });

  describe('Metric columns', () => {
    test('render the backend metrics', () => {
      render(getColumn('sessionsCount').Cell({ row: { original: { sessionsCount: 5 } } }));
      expect(screen.getByText('5')).toBeInTheDocument();

      render(getColumn('studentsEnrolled').Cell({ row: { original: { studentsEnrolled: 34 } } }));
      expect(screen.getByText('34')).toBeInTheDocument();
    });

    test('render "-" instead of placeholder values when the metrics are missing', () => {
      const row = { original: {} };

      render(getColumn('sessionsCount').Cell({ row }));
      render(getColumn('classesWithoutInstructor').Cell({ row }));
      render(getColumn('studentsEnrolled').Cell({ row }));

      expect(screen.getAllByText('-')).toHaveLength(3);
      expect(screen.queryByTestId('badge')).not.toBeInTheDocument();
    });

    test('renders a danger badge when classes are missing an instructor', () => {
      render(getColumn('classesWithoutInstructor').Cell({ row: { original: { classesWithoutInstructor: 3 } } }));

      const badge = screen.getByTestId('badge');
      expect(badge).toHaveTextContent('Missing (3)');
      expect(badge).toHaveAttribute('data-variant', 'danger');
    });

    test('renders a "Ready" badge when every class has an instructor', () => {
      render(getColumn('classesWithoutInstructor').Cell({ row: { original: { classesWithoutInstructor: 0 } } }));

      const badge = screen.getByTestId('badge');
      expect(badge).toHaveTextContent('Ready');
      expect(badge).toHaveAttribute('data-variant', 'success');
    });
  });
});

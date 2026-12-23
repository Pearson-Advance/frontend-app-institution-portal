/* eslint-disable react/prop-types */
import React from 'react';
import {
  Dropdown,
  IconButton,
  Icon,
} from '@openedx/paragon';
import { MoreHoriz } from '@openedx/paragon/icons';
import { getConfig } from '@edx/frontend-platform';

import { Badge } from 'react-paragon-topaz';

import LinkWithQuery from 'features/Main/LinkWithQuery';

import 'assets/global.scss';

const baseColumns = [
  {
    Header: '',
    accessor: 'actions',
    cellClassName: 'dropdownColumn text-center',
    disableSortBy: true,
    Cell: ({ row }) => {
      const { courseId } = row.original;
      const learningMfeUrl = getConfig().LEARNING_MICROFRONTEND_URL || '';
      const courseContentUrl = `${learningMfeUrl}/course/${encodeURIComponent(courseId)}/home`;

      return (
        <Dropdown className="dropdowntpz">
          <Dropdown.Toggle
            id={`dropdown-course-${courseId}`}
            as={IconButton}
            src={MoreHoriz}
            iconAs={Icon}
            variant="primary"
            data-testid="dropdown-action"
            alt="menu for actions"
          />
          <Dropdown.Menu popperConfig={{ strategy: 'fixed' }}>
            <Dropdown.Item
              href={courseContentUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="d-flex align-items-center"
            >
              <i className="fa-regular fa-arrow-up-right-from-square mr-2" />
              Course content
            </Dropdown.Item>
          </Dropdown.Menu>
        </Dropdown>
      );
    },
  },
  {
    Header: 'Course Name',
    accessor: 'courseName',
    Cell: ({ row }) => {
      const { courseId, courseName } = row.original;

      return (
        <LinkWithQuery
          to={`/courses/${encodeURIComponent(courseId)}`}
          className="link"
          title={courseId}
        >
          {courseName || courseId || '-'}
        </LinkWithQuery>
      );
    },
  },
  {
    Header: 'Sequence #',
    accessor: 'sequence',
    Cell: ({ row }) => <span>{row.original.sequence ?? '-'}</span>,
  },
];

const metricColumns = [
  {
    Header: 'Sessions',
    accessor: 'sessionsCount',
    Cell: ({ row }) => <span>{row.original.sessionsCount ?? '-'}</span>,
  },
  {
    Header: 'Instructor',
    accessor: 'classesWithoutInstructor',
    Cell: ({ row }) => {
      const missing = row.original.classesWithoutInstructor;

      if (missing === undefined || missing === null) { return <span>-</span>; }

      return missing > 0
        ? <Badge variant="danger" light>Missing ({missing})</Badge>
        : <Badge variant="success" light>Ready</Badge>;
    },
  },
  {
    Header: 'Students Enrolled',
    accessor: 'studentsEnrolled',
    Cell: ({ row }) => <span>{row.original.studentsEnrolled ?? '-'}</span>,
  },
];

const getColumns = ({ showMetrics = false } = {}) => (
  showMetrics ? [...baseColumns, ...metricColumns] : baseColumns
);

export { getColumns };

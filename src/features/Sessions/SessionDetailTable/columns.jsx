/* eslint-disable react/prop-types */
import React from 'react';
import {
  Dropdown,
  useToggle,
  IconButton,
  Icon,
} from '@openedx/paragon';
import { MoreHoriz } from '@openedx/paragon/icons';

import { formatUTCDate, formatInstructorsWithStatus } from 'helpers';

import AddClass from 'features/Courses/AddClass';
import LinkWithQuery from 'features/Main/LinkWithQuery';
import { useClassActions } from 'features/Classes/hooks';

import 'assets/global.scss';

const ClassActions = ({ row, onClassUpdated, onShowToast }) => {
  const {
    classId,
    className,
    masterCourseId,
    masterCourseName,
    minStudentsAllowed,
    maxStudents,
    startDate,
    endDate,
  } = row.original;

  const [isOpenEditClassModal, openEditClassModal, closeEditClassModal] = useToggle(false);
  const {
    handleViewClassContent,
    handleGradebook,
    handleSchedule,
    handleDownloadGradebook,
    isDownloadingGradebook,
  } = useClassActions(classId, onShowToast);

  const handleCloseEditClassModal = () => {
    closeEditClassModal();
    onClassUpdated();
  };

  return (
    <>
      <Dropdown className="dropdowntpz">
        <Dropdown.Toggle
          id={`dropdown-${classId}`}
          as={IconButton}
          src={MoreHoriz}
          iconAs={Icon}
          variant="primary"
          data-testid="dropdown-action"
          alt="menu for actions"
        />
        <Dropdown.Menu popperConfig={{ strategy: 'fixed' }}>
          <Dropdown.Item onClick={openEditClassModal}>
            <i className="fa-solid fa-pencil mr-2 mb-1" />
            Edit class
          </Dropdown.Item>
          <Dropdown.Item>
            <LinkWithQuery
              to={`/manage-instructors/${encodeURIComponent(masterCourseId)}/${encodeURIComponent(classId)}`}
              className="text-truncate text-decoration-none custom-text-black"
            >
              <i className="fa-regular fa-chalkboard-user mr-2 mb-1" />
              Manage Instructors
            </LinkWithQuery>
          </Dropdown.Item>
          <Dropdown.Item onClick={handleViewClassContent}>
            <i className="fa-regular fa-eye mr-2 mb-1" />
            View class content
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
        </Dropdown.Menu>
      </Dropdown>
      <AddClass
        isOpen={isOpenEditClassModal}
        onClose={handleCloseEditClassModal}
        courseInfo={{
          masterCourseName,
          masterCourseId,
          classId,
          className,
          startDate,
          endDate,
          minStudents: minStudentsAllowed,
          maxStudents,
        }}
        isEditing
      />
    </>
  );
};

const getColumns = ({
  sessionId = '',
  onClassUpdated = () => {},
  onShowToast = () => {},
} = {}) => [
  {
    Header: '',
    accessor: 'actions',
    cellClassName: 'dropdownColumn',
    disableSortBy: true,
    Cell: ({ row }) => (
      <ClassActions row={row} onClassUpdated={onClassUpdated} onShowToast={onShowToast} />
    ),
  },
  {
    Header: 'Class Name',
    accessor: 'className',
    Cell: ({ row }) => {
      const { classId, className, masterCourseId } = row.original;

      return (
        <LinkWithQuery
          to={`/sessions/${encodeURIComponent(sessionId)}/${encodeURIComponent(masterCourseId)}/${encodeURIComponent(classId)}`}
          className="link"
        >
          {className || classId || '-'}
        </LinkWithQuery>
      );
    },
  },
  {
    Header: 'Course Name',
    accessor: 'masterCourseName',
    Cell: ({ row }) => <span>{row.original.masterCourseName || row.original.masterCourseId || '-'}</span>,
  },
  {
    Header: 'Instructors',
    accessor: 'instructors',
    Cell: ({ row }) => {
      const formattedInstructors = formatInstructorsWithStatus(row.original.instructorsWithStatus);

      if (formattedInstructors && formattedInstructors.length > 0) {
        return (
          <ul className="instructors-list mb-0">
            {formattedInstructors.map((instructorName) => (
              <li key={instructorName}>{instructorName}</li>
            ))}
          </ul>
        );
      }

      return <span className="text-danger">Unassigned</span>;
    },
  },
  {
    Header: 'Min',
    accessor: 'minStudentsAllowed',
    Cell: ({ row }) => <span>{row.values.minStudentsAllowed ?? '-'}</span>,
  },
  {
    Header: 'Max',
    accessor: 'maxStudents',
    Cell: ({ row }) => <span>{row.values.maxStudents ?? '-'}</span>,
  },
  {
    Header: 'Students Enrolled',
    accessor: 'numberOfStudents',
    Cell: ({ row }) => <span>{row.values.numberOfStudents ?? 0}</span>,
  },
  {
    Header: 'Start date',
    accessor: 'startDate',
    Cell: ({ row }) => (row.values.startDate ? formatUTCDate(row.values.startDate, 'MM/dd/yy') : '-'),
  },
  {
    Header: 'End date',
    accessor: 'endDate',
    Cell: ({ row }) => (row.values.endDate ? formatUTCDate(row.values.endDate, 'MM/dd/yy') : '-'),
  },
];

export { getColumns };

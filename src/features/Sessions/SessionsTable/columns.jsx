/* eslint-disable react/prop-types */
import React, { useState } from 'react';
import {
  Dropdown,
  IconButton,
  Icon,
  useToggle,
} from '@openedx/paragon';
import { MoreHoriz } from '@openedx/paragon/icons';
import { useNavigate } from 'react-router-dom';
import { logError } from '@edx/frontend-platform/logging';
import { Badge } from 'react-paragon-topaz';

import { formatUTCDate } from 'helpers';
import { useInstitutionIdQueryParam } from 'hooks';

import LinkWithQuery from 'features/Main/LinkWithQuery';
import DeleteModal from 'features/Common/DeleteModal';
import AddSessionModal from 'features/Sessions/AddSessionModal';
import EnrollStudentModal from 'features/Sessions/EnrollStudentModal';
import { sessionModalDeleteText } from 'features/constants';

import {
  useDeleteSessionMutation,
  useUpdateSessionMutation,
} from 'features/Sessions/data/sessionsApi';
import {
  extractApiErrorMessage,
  getSessionClassesPath,
  isSessionCreationFailed,
} from 'features/Sessions/data/utils';
import { useEditSession, useRetrySession } from 'features/Sessions/hooks';

import 'assets/global.scss';

const SessionActions = ({ row, onShowToast = () => {} }) => {
  const {
    id,
    name,
    startDate,
    hidden,
  } = row.original;

  const [deleteSession, { isLoading: isDeleting }] = useDeleteSessionMutation();
  const [updateSession, { isLoading: isUpdatingVisibility }] = useUpdateSessionMutation();

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isEditModalOpen, openEditModal, closeEditModal] = useToggle(false);
  const [isEnrollModalOpen, openEnrollModal, closeEnrollModal] = useToggle(false);
  const { handleSubmit: handleEditSession, isLoading: isEditing } = useEditSession({
    sessionId: id,
    onShowToast,
    onClose: closeEditModal,
  });
  const { handleRetry, isLoading: isRetrying } = useRetrySession({ sessionId: id, onShowToast });
  const creationFailed = isSessionCreationFailed(row.original);
  const navigate = useNavigate();
  const addQueryParam = useInstitutionIdQueryParam();

  const handleViewClasses = () => navigate(addQueryParam(getSessionClassesPath(id)));

  const handleToggleVisibility = async () => {
    const newHiddenState = !hidden;

    try {
      await updateSession({
        sessionId: id,
        data: { hidden: newHiddenState },
      }).unwrap();

      onShowToast(
        newHiddenState
          ? 'Session hidden successfully.'
          : 'Session is now visible.',
      );
    } catch (error) {
      logError(error);
      onShowToast(extractApiErrorMessage(error, 'Could not update session visibility.'));
    }
  };

  const handleDelete = async () => {
    try {
      await deleteSession(id).unwrap();
      setIsDeleteModalOpen(false);
      onShowToast('Session deleted successfully.');
    } catch (error) {
      logError(error);
      setIsDeleteModalOpen(false);
      onShowToast(extractApiErrorMessage(error, 'Could not delete session.'));
    }
  };

  return (
    <>
      <Dropdown className="dropdowntpz">
        <Dropdown.Toggle
          id={`dropdown-${id}`}
          as={IconButton}
          src={MoreHoriz}
          iconAs={Icon}
          variant="primary"
          data-testid="dropdown-action"
          alt="menu for actions"
        />
        <Dropdown.Menu popperConfig={{ strategy: 'fixed' }}>
          {creationFailed && (
            <Dropdown.Item onClick={handleRetry} disabled={isRetrying}>
              <i className="mb-1 mr-2 fa-solid fa-rotate-right" />
              {isRetrying ? 'Retrying...' : 'Retry creation'}
            </Dropdown.Item>
          )}
          <Dropdown.Item onClick={openEditModal}>
            <i className="mb-1 mr-2 fa-solid fa-pencil" />
            Edit session
          </Dropdown.Item>

          <Dropdown.Item onClick={openEnrollModal}>
            <i className="mr-2 fa-solid fa-user-plus" />
            Enroll students
          </Dropdown.Item>

          <Dropdown.Item onClick={handleViewClasses}>
            <i className="mb-1 mr-2 fa-regular fa-chalkboard" />
            View classes
          </Dropdown.Item>

          <Dropdown.Item
            onClick={handleToggleVisibility}
            disabled={isUpdatingVisibility}
          >
            <i className={`fa-regular ${hidden ? 'fa-eye' : 'fa-eye-slash'} mr-2 mb-1`} />
            {hidden ? 'Show session' : 'Hide session'}
          </Dropdown.Item>

          <Dropdown.Item
            onClick={() => setIsDeleteModalOpen(true)}
            className="text-danger"
          >
            <i className="mb-1 mr-2 fa-regular fa-trash" />
            Delete session
          </Dropdown.Item>
        </Dropdown.Menu>
      </Dropdown>

      <AddSessionModal
        isOpen={isEditModalOpen}
        onClose={closeEditModal}
        onSubmit={handleEditSession}
        isLoading={isEditing}
        sessionData={{ sessionId: id, sessionName: name, startDate }}
        isEditing
      />

      <EnrollStudentModal
        isOpen={isEnrollModalOpen}
        onClose={closeEnrollModal}
        sessionId={id}
        sessionName={name}
      />

      <DeleteModal
        isLoading={isDeleting}
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        handleDelete={handleDelete}
        title={sessionModalDeleteText?.title || 'Delete Session'}
        textModal={sessionModalDeleteText?.body || 'Are you sure you want to delete this session?'}
      />
    </>
  );
};

const getColumns = (onShowToast) => [
  {
    Header: '',
    accessor: 'actions',
    cellClassName: 'dropdownColumn',
    disableSortBy: true,
    Cell: ({ row }) => <SessionActions row={row} onShowToast={onShowToast} />,
  },
  {
    Header: 'Session',
    accessor: 'name',
    Cell: ({ row }) => (
      <>
        <LinkWithQuery
          to={`/sessions/${encodeURIComponent(row.original.id)}`}
          className="link"
        >
          {row.values.name}
        </LinkWithQuery>
        {isSessionCreationFailed(row.original) && (
          <Badge variant="danger" light className="ml-2">Creation failed</Badge>
        )}
      </>
    ),
  },
  {
    Header: 'Program',
    accessor: 'offeringName',
    Cell: ({ row }) => <span>{row.values.offeringName || '-'}</span>,
  },
  {
    Header: 'Instructors',
    accessor: 'instructors',
    Cell: ({ row }) => {
      const instructorsList = row.values.instructors || [];
      if (instructorsList.length === 0) {
        return <Badge variant="danger" light>Unassigned</Badge>;
      }
      return <span>{instructorsList.join(', ')}</span>;
    },
  },
  {
    Header: 'Classes',
    accessor: 'classesCount',
    Cell: ({ row }) => <span>{row.values.classesCount ?? 0}</span>,
  },
  {
    Header: 'Students Enrolled',
    accessor: 'studentsEnrolled',
    Cell: ({ row }) => <span>{row.values.studentsEnrolled ?? 0}</span>,
  },
  {
    Header: 'Start Date',
    accessor: 'startDate',
    Cell: ({ row }) => (row.values.startDate ? formatUTCDate(row.values.startDate, 'MM/dd/yy') : '-'),
  },
  {
    Header: 'End Date',
    accessor: 'endDate',
    Cell: ({ row }) => (row.values.endDate ? formatUTCDate(row.values.endDate, 'MM/dd/yy') : '-'),
  },
  {
    Header: 'Status',
    accessor: 'hidden',
    Cell: ({ row }) => (
      <span>{row.original.hidden ? 'Hidden' : 'Visible'}</span>
    ),
  },
];

const columns = getColumns();

export { columns, getColumns };

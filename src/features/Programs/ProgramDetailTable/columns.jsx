/* eslint-disable react/prop-types */
import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Dropdown,
  useToggle,
  IconButton,
  Icon,
} from '@openedx/paragon';
import { MoreHoriz } from '@openedx/paragon/icons';
import { logError } from '@edx/frontend-platform/logging';
import { Badge } from 'react-paragon-topaz';

import { formatUTCDate } from 'helpers';
import { useInstitutionIdQueryParam } from 'hooks';

import AddSessionModal from 'features/Sessions/AddSessionModal';
import DeleteModal from 'features/Common/DeleteModal';
import EnrollStudentModal from 'features/Sessions/EnrollStudentModal';
import FailedEnrollmentsModal from 'features/Sessions/FailedEnrollmentsModal';
import LinkWithQuery from 'features/Main/LinkWithQuery';

import { sessionModalDeleteText } from 'features/constants';

import {
  useDeleteSessionMutation,
  useGetFailedRunEnrollmentsQuery,
} from 'features/Sessions/data/sessionsApi';
import { useEditSession, useRetrySession } from 'features/Sessions/hooks';
import {
  extractApiErrorMessage,
  getSessionClassesPath,
  isSessionCreationFailed,
} from 'features/Sessions/data/utils';

import 'assets/global.scss';

/**
 * Number of enrollments of the session whose fanout failed and can be retried.
 * Every cell of the same row shares the request (same query args).
 */
const useFailedEnrollmentsCount = (sessionId) => {
  const { data } = useGetFailedRunEnrollmentsQuery(
    { offeringRunId: sessionId },
    { skip: !sessionId },
  );
  return data?.count ?? 0;
};

const SessionRowActions = ({ row, onShowToast = () => {} }) => {
  const {
    id,
    name,
    startDate,
  } = row.original;

  const [deleteSession, { isLoading: isDeleting }] = useDeleteSessionMutation();

  const [isOpenEditModal, openEditModal, closeEditModal] = useToggle(false);
  const [isOpenEnrollModal, openEnrollModal, closeEnrollModal] = useToggle(false);
  const [isOpenDeleteModal, openDeleteModal, closeDeleteModal] = useToggle(false);
  const [isOpenFailedModal, openFailedModal, closeFailedModal] = useToggle(false);
  const failedEnrollmentsCount = useFailedEnrollmentsCount(id);

  const { handleSubmit: handleEditSession, isLoading: isEditing } = useEditSession({
    sessionId: id,
    onShowToast,
    onClose: closeEditModal,
  });
  const { handleRetry, isLoading: isRetrying } = useRetrySession({ sessionId: id, onShowToast });
  const creationFailed = isSessionCreationFailed(row.original);
  const { programId } = useParams();
  const navigate = useNavigate();
  const addQueryParam = useInstitutionIdQueryParam();

  const handleViewClasses = () => navigate(addQueryParam(getSessionClassesPath(id, programId)));

  const handleDeleteSession = async (sessionId) => {
    try {
      await deleteSession(sessionId).unwrap();
      onShowToast('Session deleted successfully.');
    } catch (error) {
      logError(error);
      onShowToast(extractApiErrorMessage(error, 'Session could not be deleted.'));
    }
    closeDeleteModal();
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
              <i className="fa-solid fa-rotate-right mr-2 mb-1" />
              {isRetrying ? 'Retrying...' : 'Retry creation'}
            </Dropdown.Item>
          )}
          {failedEnrollmentsCount > 0 && (
            <Dropdown.Item onClick={openFailedModal}>
              <i className="fa-solid fa-user-clock mr-2 mb-1" />
              Retry enrollments ({failedEnrollmentsCount})
            </Dropdown.Item>
          )}
          <Dropdown.Item onClick={openEditModal}>
            <i className="fa-solid fa-pencil mr-2 mb-1" />
            Edit session
          </Dropdown.Item>
          <Dropdown.Item onClick={openEnrollModal}>
            <i className="fa-solid fa-user-plus mr-2" />
            Enroll student
          </Dropdown.Item>
          <Dropdown.Item onClick={handleViewClasses}>
            <i className="fa-regular fa-chalkboard mr-2 mb-1" />
            View classes
          </Dropdown.Item>
          <Dropdown.Item onClick={openDeleteModal} className="text-danger">
            <i className="fa-regular fa-trash mr-2 mb-1" />
            Delete session
          </Dropdown.Item>
        </Dropdown.Menu>
      </Dropdown>

      <AddSessionModal
        isOpen={isOpenEditModal}
        onClose={closeEditModal}
        onSubmit={handleEditSession}
        isLoading={isEditing}
        sessionData={{ sessionId: id, sessionName: name, startDate }}
        isEditing
      />

      <EnrollStudentModal
        isOpen={isOpenEnrollModal}
        onClose={closeEnrollModal}
        sessionId={id}
        sessionName={name}
      />

      <FailedEnrollmentsModal
        isOpen={isOpenFailedModal}
        onClose={closeFailedModal}
        sessionId={id}
        sessionName={name}
        onShowToast={onShowToast}
      />

      <DeleteModal
        isLoading={isDeleting}
        isOpen={isOpenDeleteModal}
        onClose={closeDeleteModal}
        handleDelete={() => handleDeleteSession(id)}
        title={sessionModalDeleteText.title}
        textModal={sessionModalDeleteText.body}
      />
    </>
  );
};

const SessionNameCell = ({ row }) => {
  const { programId } = useParams();
  const failedEnrollmentsCount = useFailedEnrollmentsCount(row.original.id);
  return (
    <>
      <LinkWithQuery
        to={`/sessions/${encodeURIComponent(row.original.id)}?programId=${encodeURIComponent(programId)}`}
        className="link"
      >
        {row.values.name}
      </LinkWithQuery>
      {isSessionCreationFailed(row.original) && (
        <Badge variant="danger" light className="ml-2">Creation failed</Badge>
      )}
      {failedEnrollmentsCount > 0 && (
        <Badge variant="warning" light className="ml-2">
          {failedEnrollmentsCount} incomplete enrollment(s)
        </Badge>
      )}
    </>
  );
};

const getColumns = (onShowToast = () => {}) => [
  {
    Header: '',
    accessor: 'actions',
    cellClassName: 'dropdownColumn',
    disableSortBy: true,
    Cell: ({ row }) => <SessionRowActions row={row} onShowToast={onShowToast} />,
  },
  {
    Header: 'Session Name',
    accessor: 'name',
    Cell: SessionNameCell,
  },
  {
    Header: 'Instructor',
    accessor: 'instructors',
    Cell: ({ row }) => {
      const instructorsList = row.values.instructors || [];

      if (instructorsList.length > 0) {
        return (
          <ul className="instructors-list mb-0">
            {instructorsList.map((instructorName) => (
              <li key={instructorName}>{instructorName}</li>
            ))}
          </ul>
        );
      }

      return <span className="text-danger">Unassigned</span>;
    },
  },
  {
    Header: 'Students Enrolled',
    accessor: 'studentsEnrolled',
    Cell: ({ row }) => (
      <span>{row.values.studentsEnrolled ?? 0}</span>
    ),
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

const columns = getColumns();

export { columns, getColumns };

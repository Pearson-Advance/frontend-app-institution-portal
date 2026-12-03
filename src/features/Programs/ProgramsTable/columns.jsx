/* eslint-disable react/prop-types */
import React, { useState } from 'react';
import { useSelector } from 'react-redux';

import {
  Dropdown,
  IconButton,
  Icon,
  useToggle,
} from '@openedx/paragon';
import { MoreHoriz } from '@openedx/paragon/icons';

import AddSessionModal from 'features/Sessions/AddSessionModal';
import LinkWithQuery from 'features/Main/LinkWithQuery';
import { useCreateSession } from 'features/Sessions/hooks';
import { useGetInstitutionLicensesQuery } from 'features/Programs/data/programsApi';

const EMPTY_LICENSE_OPTIONS = [];

const ProgramActions = ({ row }) => {
  const institution = useSelector((state) => state.main.selectedInstitution);

  const { id } = row.original;

  const {
    data: licenseOptions = EMPTY_LICENSE_OPTIONS,
    isLoading: isLoadingLicenses,
    isError: isErrorLicenses,
  } = useGetInstitutionLicensesQuery(
    { institutionId: institution?.id },
    { skip: !institution?.id },
  );

  const [isCreateSessionOpen, openCreateSession, closeCreateSession] = useToggle(false);
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  const handleShowToast = (message) => {
    setToastMessage(message);
    setShowToast(true);
  };

  const {
    handleSubmit: handleCreateSession,
    handleRetry: handleRetrySession,
    handleClose: handleCloseCreateSession,
    isLoading: isCreatingSession,
    isRetrying: isRetryingSession,
    isRetryable,
    retryMessage,
  } = useCreateSession({
    offeringId: id,
    institutionId: institution?.id,
    onShowToast: handleShowToast,
    onClose: closeCreateSession,
  });

  return (
    <>
      <Dropdown className="dropdowntpz">
        <Dropdown.Toggle
          id="program-actions-toggle"
          as={IconButton}
          src={MoreHoriz}
          iconAs={Icon}
          variant="primary"
          data-testid="program-action"
          alt="menu for program actions"
        />
        <Dropdown.Menu popperConfig={{ strategy: 'fixed' }}>
          <Dropdown.Item onClick={openCreateSession} data-testid="create-session-action">
            <i className="fa-regular fa-calendar-plus mr-2 mb-1" />
            Create a session
          </Dropdown.Item>
        </Dropdown.Menu>
      </Dropdown>
      <AddSessionModal
        isOpen={isCreateSessionOpen}
        onClose={handleCloseCreateSession}
        onSubmit={handleCreateSession}
        isLoading={isCreatingSession}
        isRetryable={isRetryable}
        retryMessage={retryMessage}
        onRetry={handleRetrySession}
        isRetrying={isRetryingSession}
        showToast={showToast}
        setShowToast={setShowToast}
        toastMessage={toastMessage}
        licenseOptions={licenseOptions}
        isLoadingLicenses={isLoadingLicenses}
        isErrorLicenses={isErrorLicenses}
      />
    </>
  );
};

const columns = [
  {
    Header: '',
    id: 'actions',
    cellClassName: 'dropdownColumn',
    disableSortBy: true,
    Cell: ProgramActions,
  },
  {
    Header: 'Programs',
    accessor: 'name',
    Cell: ({ row }) => (
      <LinkWithQuery
        to={`/programs/${encodeURIComponent(row.original.id)}`}
        className="link"
      >
        {row.original.name}
      </LinkWithQuery>
    ),
  },
  {
    Header: 'Courses',
    accessor: 'coursesCount',
  },
  {
    Header: 'Sessions',
    accessor: 'runsCount',
  },
];

export { columns };

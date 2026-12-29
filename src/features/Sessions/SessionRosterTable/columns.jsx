/* eslint-disable react/prop-types */
import React from 'react';
import {
  Dropdown,
  IconButton,
  Icon,
} from '@openedx/paragon';
import { MoreHoriz } from '@openedx/paragon/icons';
import { Badge } from 'react-paragon-topaz';

import { formatUTCDate } from 'helpers';
import LinkWithQuery from 'features/Main/LinkWithQuery';

/**
 * Label and badge variant of each `fanout_status` of an active run enrollment:
 * `completed` is a healthy enrollment, `pending` is in progress and `failed` stopped partway.
 */
export const ENROLLMENT_STATUS_BADGES = {
  completed: { label: 'Enrolled', variant: 'success' },
  pending: { label: 'Pending', variant: 'warning' },
  failed: { label: 'Failed', variant: 'danger' },
};

export const UNENROLLED_BADGE = { label: 'Unenrolled', variant: 'light' };

const formatDate = (date) => (date ? formatUTCDate(date, 'MM/dd/yy') : '--');

const EnrollmentActions = ({ row, onUnenroll }) => (
  <Dropdown className="dropdowntpz">
    <Dropdown.Toggle
      id={`dropdown-enrollment-${row.original.id}`}
      as={IconButton}
      src={MoreHoriz}
      iconAs={Icon}
      variant="primary"
      data-testid="dropdown-action"
      alt="menu for actions"
    />
    <Dropdown.Menu popperConfig={{ strategy: 'fixed' }}>
      <Dropdown.Item
        className="text-danger"
        // An unenrolled learner (`is_active=false`) has nothing left to unenroll.
        disabled={row.original.isActive === false}
        onClick={() => onUnenroll(row.original)}
        data-testid="unenroll-student"
      >
        <i className="fa-regular fa-trash mr-2 mb-1" />
        Unenroll student
      </Dropdown.Item>
    </Dropdown.Menu>
  </Dropdown>
);

const getColumns = ({ onUnenroll = () => {} } = {}) => [
  {
    Header: '',
    accessor: 'id',
    cellClassName: 'dropdownColumn',
    disableSortBy: true,
    Cell: ({ row }) => <EnrollmentActions row={row} onUnenroll={onUnenroll} />,
  },
  {
    Header: 'Student',
    accessor: 'username',
    Cell: ({ row }) => (
      <LinkWithQuery
        to={`/students/${encodeURIComponent(row.original.email)}`}
        className="link"
      >
        {row.values.username}
      </LinkWithQuery>
    ),
  },
  {
    Header: 'Email',
    accessor: 'email',
    Cell: ({ row }) => (
      <a href={`mailto:${row.values.email}`} className="link">
        {row.values.email}
      </a>
    ),
  },
  {
    Header: 'Last Login',
    accessor: 'lastLogin',
    Cell: ({ row }) => <span>{formatDate(row.values.lastLogin)}</span>,
  },
  {
    Header: 'Last Access',
    accessor: 'lastAccess',
    Cell: ({ row }) => <span>{formatDate(row.values.lastAccess)}</span>,
  },
  {
    Header: 'Status',
    accessor: 'fanoutStatus',
    Cell: ({ row }) => {
      const status = row.values.fanoutStatus?.toLowerCase();
      // `is_active=false` is a learner who was unenrolled, whatever its fanout status.
      const { label, variant } = (row.original.isActive === false && UNENROLLED_BADGE)
        || ENROLLMENT_STATUS_BADGES[status]
        || { label: status || '--', variant: 'light' };

      return (
        <Badge variant={variant} light className="text-capitalize">
          {label}
        </Badge>
      );
    },
  },
];

export { getColumns };

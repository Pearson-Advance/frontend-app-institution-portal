/* eslint-disable react/prop-types */
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';

import { getColumns, ENROLLMENT_STATUS_BADGES } from 'features/Sessions/SessionRosterTable/columns';

jest.mock('helpers', () => ({
  formatUTCDate: jest.fn((date) => `formatted-${date}`),
}));

jest.mock('features/Main/LinkWithQuery', () => function MockLink({ to, children, className }) {
  return <a href={to} className={className} data-testid="student-link">{children}</a>;
});

const enrollment = {
  id: 41,
  username: 'jdoe',
  email: 'jdoe@example.com',
  fanoutStatus: 'completed',
  lastLogin: '2026-12-10T14:22:03Z',
  lastAccess: '2026-08-14T20:00:56Z',
};

const renderCell = (accessor, original = enrollment, options = {}) => {
  const column = getColumns(options).find((col) => col.accessor === accessor);
  const { Cell } = column;
  const row = { original, values: { [accessor]: original[accessor] } };
  return render(<Cell row={row} />);
};

describe('SessionRosterTable columns', () => {
  test('defines the roster columns in order', () => {
    expect(getColumns().map((col) => col.Header)).toEqual([
      '', 'Student', 'Email', 'Last Login', 'Last Access', 'Status',
    ]);
  });

  test('links the student name to the student detail page', () => {
    renderCell('username');

    const link = screen.getByTestId('student-link');
    expect(link).toHaveTextContent('jdoe');
    expect(link).toHaveAttribute('href', '/students/jdoe%40example.com');
  });

  test('renders the email as a mailto link', () => {
    renderCell('email');

    expect(screen.getByText('jdoe@example.com')).toHaveAttribute('href', 'mailto:jdoe@example.com');
  });

  test('shows the last login and last access dates', () => {
    renderCell('lastLogin');
    expect(screen.getByText('formatted-2026-12-10T14:22:03Z')).toBeInTheDocument();

    renderCell('lastAccess');
    expect(screen.getByText('formatted-2026-08-14T20:00:56Z')).toBeInTheDocument();
  });

  test('shows -- when the learner never logged in', () => {
    renderCell('lastLogin', { ...enrollment, lastLogin: null });

    expect(screen.getByText('--')).toBeInTheDocument();
  });

  test.each(Object.entries(ENROLLMENT_STATUS_BADGES))(
    'renders the "%s" fanout status as "%s"',
    (status, { label }) => {
      renderCell('fanoutStatus', { ...enrollment, fanoutStatus: status });

      expect(screen.getByText(label)).toBeInTheDocument();
    },
  );

  test('renders an inactive enrollment as "Unenrolled"', () => {
    renderCell('fanoutStatus', { ...enrollment, isActive: false });

    expect(screen.getByText('Unenrolled')).toBeInTheDocument();
  });

  test('renders an unknown status as is', () => {
    renderCell('fanoutStatus', { ...enrollment, fanoutStatus: 'other' });

    expect(screen.getByText('other')).toBeInTheDocument();
  });

  test('"Unenroll student" calls onUnenroll with the enrollment', () => {
    const onUnenroll = jest.fn();
    renderCell('id', enrollment, { onUnenroll });

    fireEvent.click(screen.getByTestId('dropdown-action'));
    const unenroll = screen.getByTestId('unenroll-student');
    expect(unenroll).toHaveTextContent('Unenroll student');
    expect(unenroll).not.toHaveAttribute('aria-disabled', 'true');

    fireEvent.click(unenroll);
    expect(onUnenroll).toHaveBeenCalledWith(enrollment);
  });

  test('disables "Unenroll student" for an unenrolled learner', () => {
    renderCell('id', { ...enrollment, isActive: false });

    fireEvent.click(screen.getByTestId('dropdown-action'));

    expect(screen.getByTestId('unenroll-student')).toHaveAttribute('aria-disabled', 'true');
  });
});

/* eslint-disable react/prop-types, func-names */
import React from 'react';
import { screen, fireEvent, within } from '@testing-library/react';
import { renderWithProviders } from 'test-utils';

import ProgramDetailPage from 'features/Programs/ProgramDetailPage';

import * as programsApiModule from 'features/Programs/data/programsApi';
import * as sessionsApiModule from 'features/Sessions/data/sessionsApi';

const mockNavigate = jest.fn();
const mockRefetchProgram = jest.fn();
jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useParams: () => ({ programId: 'program-v1%3A101' }),
  useNavigate: () => mockNavigate,
}));

jest.mock('hooks', () => ({
  useInstitutionIdQueryParam: () => jest.fn((path) => `${path}?institution_id=1`),
}));

jest.mock('features/Main/LinkWithQuery', () => function ({ to, children, className }) {
  return (
    <a href={to} className={className} data-testid="link-with-query">
      {children}
    </a>
  );
});

jest.mock('features/Sessions/AddSessionModal', () => function ({
  isOpen, onClose, license, isLoadingLicense, isErrorLicense,
}) {
  return isOpen ? (
    <div data-testid="add-session-modal">
      <span data-testid="modal-license">{license ? `${license.licenseId}:${license.licenseName}` : 'no-license'}</span>
      <span data-testid="modal-license-state">{`loading=${isLoadingLicense} error=${isErrorLicense}`}</span>
      <button onClick={onClose} type="button">Close Modal</button>
    </div>
  ) : null;
});

jest.mock('features/Programs/ProgramDetailTable', () => function ({ isLoading, count }) {
  return (
    <div data-testid="program-detail-table">
      {isLoading ? <span>Loading Table...</span> : <span>Table Loaded with {count} items</span>}
    </div>
  );
});

describe('ProgramDetailPage Component', () => {
  const mockProgramData = {
    name: 'Master in Computer Science',
    studentsEnrolled: 999,
    runsCount: 3,
    license: { licenseId: 7, licenseName: 'Offering License' },
  };

  const mockSessionsData = {
    results: [
      { id: 's1', name: 'Cohort 1', studentsEnrolled: 20 },
      { id: 's2', name: 'Cohort 2', studentsEnrolled: 25 },
      { id: 's3', name: 'Cohort 3', studentsEnrolled: null },
    ],
    count: 2,
    numPages: 2,
  };

  const preloadedState = {
    main: {
      selectedInstitution: { id: 1, name: 'Institution 1' },
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();

    jest.spyOn(programsApiModule, 'useGetProgramDetailQuery').mockReturnValue({
      data: mockProgramData,
      isLoading: false,
      isError: false,
      refetch: mockRefetchProgram,
    });

    jest.spyOn(sessionsApiModule, 'useGetSessionsByOfferingQuery').mockReturnValue({
      data: mockSessionsData,
      isLoading: false,
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('renders program details header, cards, and action buttons', () => {
    renderWithProviders(<ProgramDetailPage />, { preloadedState });

    expect(screen.getByText('Program: Master in Computer Science')).toBeInTheDocument();
    expect(screen.getByText('Students enrolled')).toBeInTheDocument();
    // The total comes from the program response, not the displayed sessions (20 + 25).
    expect(screen.getByText('999')).toBeInTheDocument();
    expect(screen.getByText('Sessions')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();

    expect(screen.getByRole('button', { name: /add session/i })).toBeInTheDocument();
    expect(screen.getByText('View courses')).toBeInTheDocument();
  });

  test('shows a real zero count from the backend', () => {
    jest.spyOn(programsApiModule, 'useGetProgramDetailQuery').mockReturnValue({
      data: { ...mockProgramData, studentsEnrolled: 0 },
      isLoading: false,
      isError: false,
      refetch: mockRefetchProgram,
    });

    renderWithProviders(<ProgramDetailPage />, { preloadedState });

    expect(within(screen.getByText('Students enrolled').parentElement).getByText('0')).toBeInTheDocument();
  });

  test.each([null, undefined])('shows a dash when the program count is %s', (studentsEnrolled) => {
    jest.spyOn(programsApiModule, 'useGetProgramDetailQuery').mockReturnValue({
      data: { ...mockProgramData, studentsEnrolled },
      isLoading: false,
      isError: false,
      refetch: mockRefetchProgram,
    });

    renderWithProviders(<ProgramDetailPage />, { preloadedState });

    expect(within(screen.getByText('Students enrolled').parentElement).getByText('-')).toBeInTheDocument();
  });

  test('shows a dash while program details load', () => {
    jest.spyOn(programsApiModule, 'useGetProgramDetailQuery').mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
      refetch: mockRefetchProgram,
    });

    renderWithProviders(<ProgramDetailPage />, { preloadedState });

    expect(within(screen.getByText('Students enrolled').parentElement).getByText('-')).toBeInTheDocument();
  });

  test('shows a program detail error with a retry action', () => {
    jest.spyOn(programsApiModule, 'useGetProgramDetailQuery').mockReturnValue({
      data: mockProgramData,
      isLoading: false,
      isError: true,
      refetch: mockRefetchProgram,
    });

    renderWithProviders(<ProgramDetailPage />, { preloadedState });

    expect(screen.getByText('The details of this program could not be loaded.')).toBeInTheDocument();
    // A stale count from an earlier response is not shown after an error.
    expect(within(screen.getByText('Students enrolled').parentElement).getByText('-')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(mockRefetchProgram).toHaveBeenCalledTimes(1);
  });

  test('renders table and pagination when numPages is greater than 1', () => {
    renderWithProviders(<ProgramDetailPage />, { preloadedState });

    expect(screen.getByTestId('program-detail-table')).toBeInTheDocument();
    expect(screen.getByText('Table Loaded with 2 items')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: /paginationnavigation/i })).toBeInTheDocument();
  });

  test('opens and closes the AddSessionModal', () => {
    renderWithProviders(<ProgramDetailPage />, { preloadedState });

    expect(screen.queryByTestId('add-session-modal')).not.toBeInTheDocument();

    const addSessionButton = screen.getByRole('button', { name: /add session/i });
    fireEvent.click(addSessionButton);

    expect(screen.getByTestId('add-session-modal')).toBeInTheDocument();
    expect(screen.getByTestId('modal-license')).toHaveTextContent('7:Offering License');

    const closeModalButton = screen.getByRole('button', { name: /close modal/i });
    fireEvent.click(closeModalButton);

    expect(screen.queryByTestId('add-session-modal')).not.toBeInTheDocument();
  });

  test('passes no license to the modal when no active license covers the Program', () => {
    jest.spyOn(programsApiModule, 'useGetProgramDetailQuery').mockReturnValue({
      data: { ...mockProgramData, license: null },
      isLoading: false,
      isError: false,
      refetch: mockRefetchProgram,
    });

    renderWithProviders(<ProgramDetailPage />, { preloadedState });
    fireEvent.click(screen.getByRole('button', { name: /add session/i }));

    expect(screen.getByTestId('modal-license')).toHaveTextContent('no-license');
    expect(screen.getByTestId('modal-license-state')).toHaveTextContent('loading=false error=false');
  });
});

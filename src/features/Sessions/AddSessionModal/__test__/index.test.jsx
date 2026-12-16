import React from 'react';
import { screen, fireEvent, waitFor } from '@testing-library/react';
import { renderWithProviders } from 'test-utils';
import AddSessionModal from 'features/Sessions/AddSessionModal';

describe('AddSessionModal Component', () => {
  const mockLicense = { licenseId: 1, licenseName: 'License Offering 1' };

  const defaultProps = {
    isOpen: true,
    onClose: jest.fn(),
    onSubmit: jest.fn(),
    isLoading: false,
    sessionData: null,
    isEditing: false,
    showToast: false,
    setShowToast: jest.fn(),
    toastMessage: '',
    license: mockLicense,
  };

  const mockSessionData = {
    sessionId: 'session-2026-spring',
    sessionName: 'Spring 2026 Cohort',
    startDate: '2026-03-01T00:00:00Z',
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('renders correctly in creation mode', () => {
    renderWithProviders(<AddSessionModal {...defaultProps} />);

    expect(screen.getByRole('heading', { name: 'Add session' })).toBeInTheDocument();
    expect(screen.getByTestId('session_name_input')).toHaveValue('');
    expect(screen.getByTestId('start_date_input')).toHaveValue('');
    expect(screen.queryByText('License Offering 1')).not.toBeInTheDocument();
    expect(screen.queryByTestId('session-no-license-alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /cancel/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /add session/i })).toBeEnabled();
  });

  test('shows the empty state and disables submit when no license covers the Program', () => {
    renderWithProviders(<AddSessionModal {...defaultProps} license={null} />);

    expect(screen.getByTestId('session-no-license-alert'))
      .toHaveTextContent('No active license covers this Program. Contact Pearson.');
    expect(screen.queryByText(/unable to load licenses/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /add session/i })).toBeDisabled();
  });

  test('shows the load error instead of the empty state when the license could not be loaded', () => {
    renderWithProviders(<AddSessionModal {...defaultProps} license={null} isErrorLicense />);

    expect(screen.getByText('Unable to load licenses. Please refresh and try again.')).toBeInTheDocument();
    expect(screen.queryByTestId('session-no-license-alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /add session/i })).toBeDisabled();
  });

  test('shows a loading state instead of the empty state while the license loads', () => {
    renderWithProviders(<AddSessionModal {...defaultProps} license={null} isLoadingLicense />);

    expect(screen.getByTestId('session-license-loading')).toBeInTheDocument();
    expect(screen.queryByTestId('session-no-license-alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /add session/i })).toBeDisabled();
  });

  test('populates fields correctly in edition mode', () => {
    renderWithProviders(
      <AddSessionModal
        {...defaultProps}
        isEditing
        sessionData={mockSessionData}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Edit session' })).toBeInTheDocument();
    expect(screen.getByTestId('session_name_input')).toHaveValue('Spring 2026 Cohort');
    expect(screen.getByTestId('start_date_input')).toHaveValue('2026-03-01');
    expect(screen.queryByTestId('session-no-license-alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /save changes/i })).toBeInTheDocument();
  });

  test('calls onSubmit with the Program license id when creating a new session', async () => {
    renderWithProviders(<AddSessionModal {...defaultProps} />);

    fireEvent.change(screen.getByTestId('session_name_input'), {
      target: { value: 'New Cohort 2026' },
    });

    fireEvent.change(screen.getByTestId('start_date_input'), {
      target: { value: '2026-05-01' },
    });

    const submitBtn = screen.getByRole('button', { name: /add session/i });
    expect(submitBtn).not.toBeDisabled();
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(defaultProps.onSubmit).toHaveBeenCalledWith({
        sessionName: 'New Cohort 2026',
        startDate: '2026-05-01',
        licenseId: 1,
      });
    });
  });

  test('calls onSubmit with updated formData in edition mode', async () => {
    renderWithProviders(
      <AddSessionModal
        {...defaultProps}
        isEditing
        sessionData={mockSessionData}
      />,
    );

    fireEvent.change(screen.getByTestId('session_name_input'), {
      target: { value: 'Updated Cohort Name' },
    });

    const submitBtn = screen.getByRole('button', { name: /save changes/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(defaultProps.onSubmit).toHaveBeenCalledWith({
        sessionName: 'Updated Cohort Name',
        startDate: '2026-03-01',
        licenseId: undefined,
      });
    });
  });

  test('triggers form validation when required fields are missing', () => {
    renderWithProviders(
      <AddSessionModal {...defaultProps} />,
    );

    const submitBtn = screen.getByRole('button', { name: /add session/i });
    fireEvent.click(submitBtn);

    expect(defaultProps.onSubmit).not.toHaveBeenCalled();
    expect(defaultProps.onClose).not.toHaveBeenCalled();
  });

  test('disables submit and cancel buttons while isLoading is true', () => {
    renderWithProviders(<AddSessionModal {...defaultProps} isLoading />);

    expect(screen.getByRole('button', { name: /saving\.\.\./i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /cancel/i })).toBeDisabled();
  });

  test('calls onClose when clicking Cancel button', () => {
    renderWithProviders(<AddSessionModal {...defaultProps} />);

    const cancelBtn = screen.getByRole('button', { name: /cancel/i });
    fireEvent.click(cancelBtn);

    expect(defaultProps.onClose).toHaveBeenCalled();
  });

  test('displays toast message when showToast is true', () => {
    renderWithProviders(
      <AddSessionModal
        {...defaultProps}
        showToast
        toastMessage="Session created successfully."
      />,
    );

    expect(screen.getByText('Session created successfully.')).toBeInTheDocument();
  });

  describe('retry mode', () => {
    const retryProps = {
      ...defaultProps,
      license: null,
      isRetryable: true,
      onRetry: jest.fn(),
    };

    test('shows the retry alert, locks the form and calls onRetry instead of onSubmit', async () => {
      renderWithProviders(<AddSessionModal {...retryProps} />);

      expect(screen.getByTestId('session-retry-alert')).toBeInTheDocument();
      expect(screen.getByTestId('session_name_input')).toBeDisabled();
      expect(screen.getByTestId('start_date_input')).toBeDisabled();
      expect(screen.queryByRole('button', { name: /add session/i })).not.toBeInTheDocument();
      expect(screen.queryByTestId('session-no-license-alert')).not.toBeInTheDocument();

      const retryButton = screen.getByRole('button', { name: 'Retry' });
      expect(retryButton).toBeEnabled();
      fireEvent.click(retryButton);

      await waitFor(() => expect(retryProps.onRetry).toHaveBeenCalled());
      expect(defaultProps.onSubmit).not.toHaveBeenCalled();
    });

    test('shows the retry message inside the modal', () => {
      renderWithProviders(
        <AddSessionModal {...retryProps} retryMessage="Some course classes still failed to initialize." />,
      );

      expect(screen.getByTestId('session-retry-alert'))
        .toHaveTextContent('Some course classes still failed to initialize.');
    });

    test('disables the retry and cancel buttons while retrying', () => {
      renderWithProviders(<AddSessionModal {...retryProps} isRetrying />);

      expect(screen.getByRole('button', { name: /retrying/i })).toBeDisabled();
      expect(screen.getByRole('button', { name: /cancel/i })).toBeDisabled();
    });

    test('is ignored in edition mode', () => {
      renderWithProviders(<AddSessionModal {...retryProps} isEditing sessionData={{ sessionName: 'S' }} />);

      expect(screen.queryByTestId('session-retry-alert')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: /save changes/i })).toBeInTheDocument();
    });
  });
});

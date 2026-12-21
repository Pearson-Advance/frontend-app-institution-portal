import { waitFor, fireEvent } from '@testing-library/react';
import { Route } from 'react-router-dom';
import AddClass from 'features/Courses/AddClass';
import { useGetInstructorsOptionsQuery } from 'features/Instructors/data/instructorsApi';
import { renderWithProviders } from 'test-utils';
import { handleEditClass, handleNewClass } from 'features/Courses/data/api';

jest.mock('@edx/frontend-platform/logging', () => ({
  logError: jest.fn(),
}));

jest.mock('features/Courses/data/api', () => ({
  ...jest.requireActual('features/Courses/data/api'),
  handleEditClass: jest.fn(() => Promise.resolve({ data: {} })),
  handleNewClass: jest.fn(() => Promise.resolve({ data: { name: 'new class' } })),
}));

jest.mock('features/Instructors/data/instructorsApi', () => ({
  ...jest.requireActual('features/Instructors/data/instructorsApi'),
  useGetInstructorsOptionsQuery: jest.fn(),
}));

const instructorOption = {
  masterCourseName: 'Demo Course 1',
  numberOfClasses: 1,
  missingClassesForInstructor: null,
  numberOfStudents: 1,
  numberOfPendingStudents: 11,
  instructorName: 'Sam Sepiol',
  instructorUsername: 's4mS3pi0l',
};

const courseInfoMocked = {
  masterCourseId: 'course-v1:XXX+YYY+2023',
  masterCourseName: 'Demo Course 1',
};

const basePath = `/courses/${encodeURIComponent(
  'course-v1:XXX+YYY+2023',
)}`;

describe('Add class modal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useGetInstructorsOptionsQuery.mockReturnValue({
      data: [instructorOption],
      isLoading: false,
    });
  });

  const renderComponent = (props = {}) => renderWithProviders(
    <Route
      path="/courses/:courseId"
      element={(
        <AddClass
          isOpen
          onClose={() => {}}
          finalCall={() => {}}
          courseInfo={courseInfoMocked}
          {...props}
        />
        )}
    />,
    {
      initialEntries: [basePath],
      preloadedState: { main: { selectedInstitution: { id: 1 } } },
    },
  );

  test('render add class modal and submit a new class', async () => {
    const finalCall = jest.fn();
    const { getByText, getAllByText, getByPlaceholderText } = renderComponent({ finalCall });

    const classNameField = getByPlaceholderText('Class name / Title *');
    const startDateField = getByPlaceholderText('Start date *');
    expect(getAllByText('Add Class').length).toBeGreaterThan(0);
    expect(getByText('Demo Course 1')).toBeInTheDocument();
    expect(classNameField).toBeInTheDocument();
    expect(startDateField).toBeInTheDocument();
    expect(getByPlaceholderText('End date')).toBeInTheDocument();
    expect(getByPlaceholderText('Minimum enrollment')).toBeInTheDocument();
    expect(getByPlaceholderText('Maximum enrollment')).toBeInTheDocument();
    expect(getByText('Cancel')).toBeInTheDocument();

    fireEvent.change(classNameField, { target: { value: 'new class' } });
    fireEvent.change(startDateField, { target: { value: '2023-12-10' } });
    fireEvent.click(getByText('Submit'));

    await waitFor(() => expect(handleNewClass).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(finalCall).toHaveBeenCalledTimes(1));
  });

  test('cancel button in add class modal calls onClose', () => {
    const onClose = jest.fn();
    const { getByText } = renderComponent({ onClose });

    fireEvent.click(getByText('Cancel'));

    expect(onClose).toHaveBeenCalled();
  });

  test('edits a class without a finalCall callback (session class list)', async () => {
    const onClose = jest.fn();
    const { getByText, getByPlaceholderText } = renderWithProviders(
      <Route
        path="/courses/:courseId"
        element={(
          <AddClass
            isOpen
            isEditing
            onClose={onClose}
            courseInfo={{ ...courseInfoMocked, classId: 'ccx-v1:XXX+YYY+2023+ccx@1' }}
          />
        )}
      />,
      { initialEntries: [basePath] },
    );

    fireEvent.change(getByPlaceholderText('Class name / Title *'), { target: { value: 'New title' } });
    fireEvent.change(getByPlaceholderText('Start date *'), { target: { value: '2026-12-10' } });
    fireEvent.click(getByText('Submit'));

    await waitFor(() => expect(handleEditClass).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  test('edits a class sending JSON without the hidden field', async () => {
    const { getByText, getByPlaceholderText } = renderWithProviders(
      <Route
        path="/courses/:courseId"
        element={(
          <AddClass
            isOpen
            isEditing
            onClose={() => {}}
            finalCall={() => {}}
            courseInfo={{ ...courseInfoMocked, classId: 'ccx-v1:XXX+YYY+2023+ccx@1' }}
          />
        )}
      />,
      { initialEntries: [basePath] },
    );

    fireEvent.change(getByPlaceholderText('Class name / Title *'), { target: { value: 'New title' } });
    fireEvent.change(getByPlaceholderText('Start date *'), { target: { value: '2026-12-10' } });
    fireEvent.click(getByText('Submit'));

    await waitFor(() => expect(handleEditClass).toHaveBeenCalledTimes(1));

    const [payload] = handleEditClass.mock.calls[0];

    expect(payload).not.toBeInstanceOf(FormData);
    expect(payload).not.toHaveProperty('hidden');
    expect(payload).not.toHaveProperty('end_date');
    expect(payload).toMatchObject({
      class_id: 'ccx-v1:XXX+YYY+2023+ccx@1',
      name: 'New title',
      start_date: new Date('2026-12-10').toISOString(),
    });
  });
});

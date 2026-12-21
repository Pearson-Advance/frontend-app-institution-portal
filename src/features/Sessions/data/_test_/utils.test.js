import {
  ENROLLMENT_STATUS,
  DEFAULT_ENROLLMENT_ERROR,
  isEnrollmentSuccessful,
  parseIdentifiers,
  mergeEnrollmentResults,
  groupEnrollmentResults,
  extractApiErrorMessage,
  SESSION_STATUS,
  isSessionCreationFailed,
  isEnrollmentRetryable,
  applyEnrollmentRetryOutcome,
  ENROLLMENT_RETRY_FAILED_MESSAGE,
  buildEnrollmentSummary,
  getSessionClassesPath,
} from 'features/Sessions/data/utils';

describe('Sessions data utils', () => {
  describe('isEnrollmentSuccessful', () => {
    test('treats only completed as a success', () => {
      expect(isEnrollmentSuccessful(ENROLLMENT_STATUS.COMPLETED)).toBe(true);
    });

    test.each([
      ENROLLMENT_STATUS.FAILED,
      ENROLLMENT_STATUS.REJECTED,
      'pending',
      'skipped',
      'already_enrolled',
      undefined,
    ])('treats "%s" as not successful', (status) => {
      expect(isEnrollmentSuccessful(status)).toBe(false);
    });
  });

  describe('parseIdentifiers', () => {
    test('splits by commas and newlines, trimming entries', () => {
      expect(parseIdentifiers(' a@example.com ,b\n  c \n\n,d ')).toEqual([
        'a@example.com', 'b', 'c', 'd',
      ]);
    });

    test('returns an empty list for whitespace/commas only', () => {
      expect(parseIdentifiers(' , \n ')).toEqual([]);
      expect(parseIdentifiers('')).toEqual([]);
      expect(parseIdentifiers()).toEqual([]);
    });
  });

  describe('mergeEnrollmentResults', () => {
    test('keeps previous results and lets the latest one win on conflict', () => {
      const previous = [
        { identifier: 'ok@example.com', status: 'completed' },
        { identifier: 'retry@example.com', status: 'failed', error: 'No seats.' },
      ];
      const latest = [
        { identifier: 'retry@example.com', status: 'completed' },
        { identifier: 'new@example.com', status: 'rejected', error: 'Unknown user.' },
      ];

      expect(mergeEnrollmentResults(previous, latest)).toEqual([
        { identifier: 'ok@example.com', status: 'completed' },
        { identifier: 'retry@example.com', status: 'completed' },
        { identifier: 'new@example.com', status: 'rejected', error: 'Unknown user.' },
      ]);
    });

    test('handles empty inputs', () => {
      expect(mergeEnrollmentResults()).toEqual([]);
      expect(mergeEnrollmentResults([], [{ identifier: 'a', status: 'completed' }]))
        .toEqual([{ identifier: 'a', status: 'completed' }]);
    });
  });

  describe('groupEnrollmentResults', () => {
    test('returns empty groups for no results', () => {
      expect(groupEnrollmentResults([])).toEqual({ completed: [], errorGroups: [] });
    });

    test('groups completed identifiers and errors by message', () => {
      const results = [
        { identifier: 'ok@example.com', status: 'completed', error: null },
        { identifier: 'f1', status: 'failed', error: 'No seats.' },
        { identifier: 'f2', status: 'failed', error: 'No seats.' },
        { identifier: 'r1', status: 'rejected', error: 'Unknown user.' },
      ];

      expect(groupEnrollmentResults(results)).toEqual({
        completed: ['ok@example.com'],
        errorGroups: [
          { error: 'No seats.', identifiers: ['f1', 'f2'] },
          { error: 'Unknown user.', identifiers: ['r1'] },
        ],
      });
    });

    test('falls back to a status-based message for unknown statuses without error', () => {
      const results = [{ identifier: 'p1', status: 'pending', error: null }];

      expect(groupEnrollmentResults(results)).toEqual({
        completed: [],
        errorGroups: [{ error: 'Enrollment pending.', identifiers: ['p1'] }],
      });
    });
  });

  describe('extractApiErrorMessage', () => {
    test('returns plain-string data', () => {
      expect(extractApiErrorMessage({ data: 'Server exploded' })).toBe('Server exploded');
    });

    test('returns detail', () => {
      expect(extractApiErrorMessage({ data: { detail: 'Not set up.' } })).toBe('Not set up.');
    });

    test('returns message', () => {
      expect(extractApiErrorMessage({ data: { message: 'Bad request.' } })).toBe('Bad request.');
    });

    test('joins non_field_errors', () => {
      expect(extractApiErrorMessage({
        data: { non_field_errors: ['First problem.', 'Second problem.'] },
      })).toBe('First problem. Second problem.');
    });

    test('formats field-level errors', () => {
      expect(extractApiErrorMessage({
        data: { identifiers: ['This field is required.', 'Too long.'], other: 'Invalid.' },
      })).toBe('identifiers: This field is required., Too long.\nother: Invalid.');
    });

    test('can omit field names from field-level errors', () => {
      expect(extractApiErrorMessage(
        { data: { name: ['Duplicated name.'] } },
        'Fallback.',
        { includeFieldNames: false },
      )).toBe('Duplicated name.');
    });

    test('falls back to error.message when data is empty', () => {
      expect(extractApiErrorMessage({ data: {}, message: 'Network Error' })).toBe('Network Error');
    });

    test('ignores HTML error pages returned by the server', () => {
      const html = '<!DOCTYPE html><html><head><title>Page not found</title></head><body><h1>Not Found</h1></body></html>';
      expect(extractApiErrorMessage({ data: html, message: 'Request failed with status code 404' }))
        .toBe(DEFAULT_ENROLLMENT_ERROR);
      expect(extractApiErrorMessage({ data: '<h1>Server Error (500)</h1>' })).toBe(DEFAULT_ENROLLMENT_ERROR);
      expect(extractApiErrorMessage({ data: { detail: '<html><body>Bad Gateway</body></html>' } }))
        .toBe(DEFAULT_ENROLLMENT_ERROR);
    });

    test('ignores overly long messages', () => {
      expect(extractApiErrorMessage({ data: 'x'.repeat(1000) })).toBe(DEFAULT_ENROLLMENT_ERROR);
    });

    test('falls back to the generic message', () => {
      expect(extractApiErrorMessage({})).toBe(DEFAULT_ENROLLMENT_ERROR);
      expect(extractApiErrorMessage(undefined)).toBe(DEFAULT_ENROLLMENT_ERROR);
      expect(extractApiErrorMessage({ data: '' })).toBe(DEFAULT_ENROLLMENT_ERROR);
    });
  });
});

describe('isSessionCreationFailed', () => {
  test('is true only for creation_failed sessions', () => {
    expect(isSessionCreationFailed({ status: SESSION_STATUS.CREATION_FAILED })).toBe(true);
    expect(isSessionCreationFailed({ status: SESSION_STATUS.ACTIVE })).toBe(false);
    expect(isSessionCreationFailed(undefined)).toBe(false);
  });
});

describe('isEnrollmentRetryable', () => {
  test('only failed rows with a run enrollment id are retryable', () => {
    expect(isEnrollmentRetryable({ status: 'failed', run_enrollment: { id: 1 } })).toBe(true);
    expect(isEnrollmentRetryable({ status: 'failed', run_enrollment: null })).toBe(false);
    expect(isEnrollmentRetryable({ status: 'rejected', run_enrollment: null })).toBe(false);
    expect(isEnrollmentRetryable({ status: 'completed', run_enrollment: { id: 1 } })).toBe(false);
    expect(isEnrollmentRetryable(undefined)).toBe(false);
  });
});

describe('applyEnrollmentRetryOutcome', () => {
  const row = {
    identifier: 'a@example.com',
    status: 'failed',
    error: 'boom',
    run_enrollment: { id: 1 },
  };

  test('marks the row completed when the fanout completes', () => {
    expect(applyEnrollmentRetryOutcome(row, {
      status: 'fulfilled',
      value: { id: 1, fanoutStatus: 'completed' },
    })).toEqual({ ...row, status: 'completed', error: null });
  });

  test('keeps the row failed when the fanout still fails', () => {
    expect(applyEnrollmentRetryOutcome(row, {
      status: 'fulfilled',
      value: { id: 1, fanoutStatus: 'failed' },
    })).toEqual({ ...row, status: 'failed', error: ENROLLMENT_RETRY_FAILED_MESSAGE });
  });

  test('rejects the row with the backend message on a 400', () => {
    expect(applyEnrollmentRetryOutcome(row, {
      status: 'rejected',
      reason: { status: 400, data: { detail: 'The session is not active.' } },
    })).toEqual({ ...row, status: 'rejected', error: 'The session is not active.' });
  });

  test('keeps the row failed on unexpected errors', () => {
    expect(applyEnrollmentRetryOutcome(row, {
      status: 'rejected',
      reason: { status: 500, data: '<html></html>' },
    })).toEqual({ ...row, status: 'failed', error: DEFAULT_ENROLLMENT_ERROR });
  });
});

describe('buildEnrollmentSummary', () => {
  test('lists enrolled learners and groups the errors', () => {
    expect(buildEnrollmentSummary([
      { identifier: 'a', status: 'completed' },
      { identifier: 'b', status: 'rejected', error: 'Unknown user.' },
      { identifier: 'c', status: 'rejected', error: 'Unknown user.' },
      { identifier: 'd', status: 'pending', error: null },
    ])).toBe('Successfully enrolled: a. Unknown user: b, c. Enrollment pending: d.');
  });

  test('falls back to a generic success message when there are no results', () => {
    expect(buildEnrollmentSummary([])).toBe('Successfully enrolled student(s) in the session.');
  });
});

describe('getSessionClassesPath', () => {
  test('builds the class list path of the session', () => {
    expect(getSessionClassesPath('run 1')).toBe('/sessions/run%201/classes');
  });

  test('keeps the program as query param', () => {
    expect(getSessionClassesPath(8, 'prog/1')).toBe('/sessions/8/classes?programId=prog%2F1');
  });
});

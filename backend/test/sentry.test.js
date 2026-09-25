const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');

const { initSentry, isSentryEnabled, captureBackendError, Sentry } = require('../config/sentry');
const errorTracker = require('../services/errorTracker');

test('Sentry Backend Service Tests', async (t) => {
  await t.test('initSentry is safe to invoke and returns boolean', () => {
    const result = initSentry();
    assert.strictEqual(typeof result, 'boolean');
  });

  await t.test('isSentryEnabled returns boolean based on environment', () => {
    const enabled = isSentryEnabled();
    assert.strictEqual(typeof enabled, 'boolean');
  });

  await t.test('captureBackendError executes without throwing when error is provided', () => {
    assert.doesNotThrow(() => {
      captureBackendError(new Error('Test backend error for unit test'), {
        category: 'test',
        projectId: 'test-project-123',
        userId: 'test-user-456',
        route: '/api/test',
        extra: { detail: 'unit test verification' },
      });
    });
  });

  await t.test('captureBackendError handles non-Error objects safely', () => {
    assert.doesNotThrow(() => {
      captureBackendError('raw string error message', { category: 'string_error' });
      captureBackendError({ custom: 'object error' }, { category: 'object_error' });
      captureBackendError(null, { category: 'null_error' });
    });
  });

  await t.test('errorTracker.captureError safely forwards to Sentry without throwing', () => {
    assert.doesNotThrow(() => {
      const errorEntry = errorTracker.captureError(
        new Error('Handled AI generation failure test'),
        'ai',
        {
          projectId: 'proj-abc',
          userId: 'user-xyz',
          route: '/api/generate',
          aiModel: 'anthropic/claude-3.5-sonnet',
          extra: { retryAttempt: 1 },
        }
      );

      assert.ok(errorEntry.id, 'Error entry must have an ID');
      assert.strictEqual(errorEntry.category, 'ai');
      assert.strictEqual(errorEntry.message, 'Handled AI generation failure test');
    });
  });

  await t.test('Sentry export exposes core Sentry SDK object', () => {
    assert.ok(Sentry, 'Sentry object should be exported');
    assert.strictEqual(typeof Sentry.captureException, 'function');
    assert.strictEqual(typeof Sentry.withScope, 'function');
  });
});

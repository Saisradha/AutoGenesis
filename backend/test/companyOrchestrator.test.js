const test = require('node:test');
const assert = require('node:assert');
const { checkApprovalRequirement, notifyApproval } = require('../ai/company/orchestrator');

test('Company Orchestration — Security Approval Gate', async (t) => {
  await t.test('flags file deletion actions for approval', () => {
    const task = { title: 'Clean up old assets', description: 'Remove unused png files' };
    const changes = [
      { action: 'modify', path: 'src/App.tsx' },
      { action: 'delete', path: 'public/logo-old.png' },
    ];
    const result = checkApprovalRequirement(task, changes);
    assert.strictEqual(result.required, true);
    assert.strictEqual(result.type, 'delete_file');
  });

  await t.test('flags database migrations and SQL schema updates for approval', () => {
    const task = { title: 'Add profiles table', description: 'Run migration for user profiles' };
    const changes = [
      { action: 'create', path: 'supabase/migrations/20260910_profiles.sql' },
    ];
    const result = checkApprovalRequirement(task, changes);
    assert.strictEqual(result.required, true);
    assert.strictEqual(result.type, 'db_migration');
  });

  await t.test('flags dependency modifications in package.json for approval', () => {
    const task = { title: 'Install analytics', description: 'Add mixpanel dependency' };
    const changes = [
      { action: 'modify', path: 'package.json' },
    ];
    const result = checkApprovalRequirement(task, changes);
    assert.strictEqual(result.required, true);
    assert.strictEqual(result.type, 'dependency_upgrade');
  });

  await t.test('flags production deploy tasks for approval', () => {
    const task = { title: 'Deploy to Production', description: 'Push latest build to live environment' };
    const changes = [{ action: 'modify', path: 'src/main.ts' }];
    const result = checkApprovalRequirement(task, changes);
    assert.strictEqual(result.required, true);
    assert.strictEqual(result.type, 'production_deploy');
  });

  await t.test('flags credential and secret modifications for approval', () => {
    const task = { title: 'Update API secret credentials', description: 'Configure new Stripe key' };
    const changes = [{ action: 'modify', path: 'src/config.ts' }];
    const result = checkApprovalRequirement(task, changes);
    assert.strictEqual(result.required, true);
    assert.strictEqual(result.type, 'secret_change');
  });

  await t.test('permits routine safe code modifications without requiring approval', () => {
    const task = { title: 'Implement hero section UI', description: 'Create responsive hero banner' };
    const changes = [
      { action: 'create', path: 'src/components/Hero.tsx' },
      { action: 'modify', path: 'src/styles/hero.css' },
    ];
    const result = checkApprovalRequirement(task, changes);
    assert.strictEqual(result.required, false);
  });

  await t.test('notifyApproval executes cleanly without throwing', () => {
    assert.doesNotThrow(() => {
      notifyApproval('approval-test-1', { approved: true, decider: 'admin' });
    });
  });
});

const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

if (!process.env.ENCRYPTION_KEY || process.env.ENCRYPTION_KEY.length < 32) {
  process.env.ENCRYPTION_KEY = 'autogenesis_test_encryption_key_32_characters_long';
}

const { encrypt, decrypt } = require('../services/githubService');

test('Backend Health & Environment Sanity Check', () => {
  assert.strictEqual(typeof process.env, 'object');
  assert.ok(process.env.ENCRYPTION_KEY, 'ENCRYPTION_KEY must be defined');
  assert.ok(process.env.ENCRYPTION_KEY.length >= 32, 'ENCRYPTION_KEY must be >= 32 characters');
});

test('Security Engine — AES-256-GCM Token Encryption & Decryption', async (t) => {
  await t.test('encrypts plaintext into iv:authTag:ciphertext format', () => {
    const plain = 'ghp_secretTokenExample1234567890abcdef';
    const cipherText = encrypt(plain);

    assert.ok(cipherText, 'Ciphertext should not be empty');
    const parts = cipherText.split(':');
    assert.strictEqual(parts.length, 3, 'Ciphertext format must be iv:authTag:ciphertext');
    assert.notStrictEqual(cipherText, plain, 'Encrypted output must not match plaintext');
  });

  await t.test('decrypts ciphertext back to original plaintext', () => {
    const original = 'ghp_super_secret_github_personal_access_token';
    const cipherText = encrypt(original);
    const decrypted = decrypt(cipherText);

    assert.strictEqual(decrypted, original, 'Decrypted text must match original');
  });

  await t.test('returns original string safely when given unencrypted input', () => {
    const raw = 'not_encrypted_string';
    const decrypted = decrypt(raw);
    assert.strictEqual(decrypted, raw, 'Should return input unchanged for non-encrypted strings');
  });

  await t.test('returns empty string when given empty input', () => {
    assert.strictEqual(encrypt(''), '');
    assert.strictEqual(decrypt(''), '');
  });
});


/**
 * Environment Variable Startup Validator
 * Ensures required production secrets and configurations are validated at boot.
 */

function validateEnv() {
  const isProduction = process.env.NODE_ENV === 'production';

  const requiredKeys = ['OPENROUTER_API_KEY', 'ENCRYPTION_KEY'];
  const missing = requiredKeys.filter((key) => !process.env[key] || !process.env[key].trim());

  if (missing.length > 0) {
    console.error(
      `\n❌ FATAL: Missing mandatory environment variable(s): ${missing.join(', ')}`
    );
    console.error(
      'Please configure your environment variables before starting the backend server.\n'
    );
    process.exit(1);
  }

  if (process.env.ENCRYPTION_KEY.trim().length < 32) {
    console.error(
      '\n❌ FATAL: ENCRYPTION_KEY must be at least 32 characters long for AES-256 security.'
    );
    process.exit(1);
  }

  if (isProduction && (!process.env.FRONTEND_ORIGIN || process.env.FRONTEND_ORIGIN.includes('localhost'))) {
    console.warn(
      '⚠️ WARNING: Running in production mode with a localhost or missing FRONTEND_ORIGIN setting.'
    );
  }

  console.log('✅ Environment configuration validated successfully.');
}

module.exports = { validateEnv };

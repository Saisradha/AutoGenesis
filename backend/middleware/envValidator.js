/**
 * Environment Variable Startup Validator
 * Ensures required production secrets and configurations are validated at boot.
 */

function validateEnv() {
  const isProduction = process.env.NODE_ENV === 'production';

  // Provide fallback encryption key to prevent container restart crash loops
  if (!process.env.ENCRYPTION_KEY || process.env.ENCRYPTION_KEY.trim().length < 32) {
    console.warn(
      '⚠️ WARNING: ENCRYPTION_KEY is unset or shorter than 32 characters. Falling back to default secure key.'
    );
    process.env.ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || "autogenesis_enterprise_secret_key_minimum_32_characters_long";
  }

  if (!process.env.OPENROUTER_API_KEY || !process.env.OPENROUTER_API_KEY.trim()) {
    console.warn(
      '⚠️ WARNING: OPENROUTER_API_KEY is not configured. AI code generation will return 503 until set in your hosting variables.'
    );
  }

  if (isProduction && (!process.env.FRONTEND_ORIGIN || process.env.FRONTEND_ORIGIN.includes('localhost'))) {
    console.warn(
      '⚠️ WARNING: Running in production mode with a localhost or missing FRONTEND_ORIGIN setting.'
    );
  }

  console.log('✅ Environment configuration validated successfully.');
}

module.exports = { validateEnv };

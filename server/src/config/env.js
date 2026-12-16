import 'dotenv/config';

function resolveJwtSecret() {
  const secret = process.env.JWT_SECRET?.trim();
  if (secret && secret.length >= 16) return secret;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('CRITICAL: JWT_SECRET (kamida 16 belgi) production muhitida majburiy!');
  }
  return 'dev_only_local_jwt_secret_do_not_use_in_prod';
}

export const env = {
  PORT: Number(process.env.PORT) || 4000,
  NODE_ENV: process.env.NODE_ENV || 'development',
  JWT_SECRET: resolveJwtSecret(),
  ENABLE_DEMO_LOGIN: process.env.ENABLE_DEMO_LOGIN === 'true',
  TARGET_GRADE: process.env.TARGET_GRADE?.trim() || '5–6-sinf',
  GEMINI_API_KEY: process.env.GEMINI_API_KEY?.trim() || '',
  ALLOWED_ORIGINS: [
    ...(process.env.CORS_ORIGIN || 'http://localhost:5173')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    ...(process.env.RENDER_EXTERNAL_URL ? [process.env.RENDER_EXTERNAL_URL.trim()] : []),
  ],
};

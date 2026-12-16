import 'dotenv/config';
import { DEFAULT_PORTS } from '@opossibim/shared';

const defaultAllowedOrigins = [
  `http://localhost:${DEFAULT_PORTS.CLIENT}`,
  `http://localhost:${DEFAULT_PORTS.ADMIN}`,
];

const parseOrigins = (raw?: string): string[] => {
  if (!raw) return defaultAllowedOrigins;
  const parsed = raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  return parsed.length > 0 ? parsed : defaultAllowedOrigins;
};

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT) || DEFAULT_PORTS.API,
  CORS_ORIGINS: parseOrigins(process.env.CORS_ORIGINS),
  DATABASE_URL: process.env.DATABASE_URL || '',
  JWT_SECRET:
    process.env.JWT_SECRET || 'opossibim-dev-secret-change-me-in-production-32chars',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
} as const;

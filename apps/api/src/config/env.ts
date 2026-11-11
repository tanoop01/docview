import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  PORT: z.string().default('4000').transform((v) => parseInt(v, 10)),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  API_BASE_URL: z.string().default('http://localhost:4000'),
  VIEWER_BASE_URL: z.string().default('http://localhost:3000'),
  ALLOWED_ORIGINS: z.string().default('http://localhost:3000,http://localhost:3001,http://localhost:4000'),
  MONGODB_URI: z.string().default('mongodb://localhost:27017/docview'),
  SESSION_DEFAULT_TTL_SECONDS: z.string().default('7200').transform((v) => parseInt(v, 10)),
  MAX_FILE_SIZE_MB: z.string().default('50').transform((v) => parseInt(v, 10)),
});

export const env = envSchema.parse(process.env);

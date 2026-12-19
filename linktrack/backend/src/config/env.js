const dotenv = require('dotenv');
const { z } = require('zod');

dotenv.config();

const httpOriginSchema = z.string().refine((value) => {
  try {
    const parsedUrl = new URL(value);
    return (
      (parsedUrl.protocol === 'http:' || parsedUrl.protocol === 'https:') &&
      parsedUrl.origin === value &&
      !parsedUrl.username &&
      !parsedUrl.password
    );
  } catch {
    return false;
  }
}, 'Must be an HTTP(S) origin without a path');

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGODB_URI: z
    .string()
    .regex(/^mongodb(?:\+srv)?:\/\//i, 'MONGODB_URI must use the mongodb:// or mongodb+srv:// scheme'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z
    .string()
    .regex(/^\d+(?:ms|s|m|h|d|w|y)?$/i, 'JWT_EXPIRES_IN must be a numeric duration'),
  CLIENT_ORIGIN: httpOriginSchema,
  BASE_URL: httpOriginSchema,
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  const details = parsedEnv.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ');

  throw new Error(`Invalid environment configuration: ${details}`);
}

module.exports = Object.freeze(parsedEnv.data);

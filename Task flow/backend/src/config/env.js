const dotenv = require("dotenv");

dotenv.config();

const requiredVariables = [
  "PORT",
  "MONGODB_URI",
  "JWT_SECRET",
  "JWT_EXPIRES_IN",
  "CLIENT_ORIGIN",
  "NODE_ENV",
];

const missingVariables = requiredVariables.filter(
  (variable) => !process.env[variable] || !process.env[variable].trim()
);

if (missingVariables.length > 0) {
  throw new Error(
    `Missing required environment variables: ${missingVariables.join(", ")}`
  );
}

const port = Number(process.env.PORT);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535");
}

if (!["development", "test", "production"].includes(process.env.NODE_ENV)) {
  throw new Error("NODE_ENV must be development, test, or production");
}

if (!/^mongodb(?:\+srv)?:\/\//.test(process.env.MONGODB_URI)) {
  throw new Error("MONGODB_URI must be a MongoDB connection URI");
}

if (!/^[1-9]\d*(?:ms|s|m|h|d|w|y)$/i.test(process.env.JWT_EXPIRES_IN)) {
  throw new Error("JWT_EXPIRES_IN must be a positive duration such as 1d or 30m");
}

let clientOrigin;
try {
  clientOrigin = new URL(process.env.CLIENT_ORIGIN);
} catch {
  throw new Error("CLIENT_ORIGIN must be a valid URL");
}

if (
  clientOrigin.origin === "null" ||
  process.env.CLIENT_ORIGIN.includes("*") ||
  clientOrigin.origin !== process.env.CLIENT_ORIGIN
) {
  throw new Error("CLIENT_ORIGIN must be a specific origin, not a wildcard");
}

if (process.env.JWT_SECRET.length < 32) {
  throw new Error("JWT_SECRET must be at least 32 characters long");
}

module.exports = Object.freeze({
  port,
  mongoUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN,
  clientOrigin: clientOrigin.origin,
  nodeEnv: process.env.NODE_ENV,
});

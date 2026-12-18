process.env.PORT = process.env.PORT || "5000";
process.env.MONGODB_URI =
  process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/taskflow-test";
process.env.JWT_SECRET =
  process.env.JWT_SECRET || "taskflow-test-secret-at-least-thirty-two-characters";
process.env.JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "1d";
process.env.CLIENT_ORIGIN =
  process.env.CLIENT_ORIGIN || "http://localhost:5500";
process.env.NODE_ENV = "test";

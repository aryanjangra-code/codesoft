const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const env = require("./config/env");
const errorHandler = require("./middleware/errorHandler");
const notFound = require("./middleware/notFound");
const ApiError = require("./utils/ApiError");
const authRoutes = require("./routes/auth.routes");
const taskRoutes = require("./routes/task.routes");
const dashboardRoutes = require("./routes/dashboard.routes");
const { rejectUnsafeKeys } = require("./middleware/validate");

const app = express();

app.use(helmet());
app.use(cors({ origin: env.clientOrigin }));
app.use(express.json({ limit: "10kb" }));
app.use(rejectUnsafeKeys);

if (env.nodeEnv !== "test") {
  app.use(morgan("combined"));
}

app.get("/api/health", (req, res) => {
  res.status(200).json({ status: "ok" });
});

app.use("/api/auth", authRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/dashboard", dashboardRoutes);

app.use(notFound);

app.use((error, req, res, next) => {
  if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
    return next(new ApiError(400, "Invalid JSON request body"));
  }

  return next(error);
});

app.use(errorHandler);

module.exports = app;

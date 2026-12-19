const app = require("./app");
const connectDB = require("./config/db");
const env = require("./config/env");

async function startServer() {
  await connectDB();

  return app.listen(env.port, () => {
    console.log(`TaskFlow API listening on port ${env.port}`);
  });
}

if (require.main === module) {
  startServer().catch((error) => {
    console.error("Failed to start TaskFlow API:", error.message);
    process.exitCode = 1;
  });
}

module.exports = startServer;

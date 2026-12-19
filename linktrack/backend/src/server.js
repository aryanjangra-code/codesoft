const app = require('./app');
const env = require('./config/env');
const { connectToDatabase } = require('./config/db');

async function startServer() {
  await connectToDatabase(env.MONGODB_URI);

  const server = app.listen(env.PORT, () => {
    console.log(`LinkTrack API listening on port ${env.PORT}`);
  });

  return server;
}

startServer().catch((error) => {
  console.error(
    `Unable to start LinkTrack API (${error.name}); check the MongoDB connection settings and server availability.`,
  );
  process.exitCode = 1;
});

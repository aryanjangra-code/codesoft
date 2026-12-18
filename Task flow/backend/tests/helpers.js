const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const { MongoMemoryServer } = require("mongodb-memory-server");
const User = require("../src/models/User");
const env = require("../src/config/env");

let mongoServer;

async function connectTestDatabase() {
  mongoServer = await MongoMemoryServer.create({
    instance: { launchTimeout: 30000 },
  });
  await mongoose.connect(mongoServer.getUri());
}

async function clearTestDatabase() {
  if (mongoose.connection.db) {
    const collections = await mongoose.connection.db.collections();
    await Promise.all(collections.map((collection) => collection.deleteMany({})));
  }
}

async function disconnectTestDatabase() {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
}

async function createTestUser(name, email) {
  const user = await User.create({
    name,
    email,
    passwordHash: "test-password-hash",
  });
  const token = jwt.sign({ sub: user.id }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });

  return { user, token };
}

module.exports = {
  connectTestDatabase,
  clearTestDatabase,
  disconnectTestDatabase,
  createTestUser,
};

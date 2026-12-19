process.env.PORT = '5000';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/linktrack-test';
process.env.JWT_SECRET = 'test-secret-with-at-least-thirty-two-characters';
process.env.JWT_EXPIRES_IN = '1d';
process.env.CLIENT_ORIGIN = 'http://localhost:5500';
process.env.BASE_URL = 'http://localhost:5000';
process.env.NODE_ENV = 'test';

jest.setTimeout(30000);

const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongoServer;
let accountSequence = 0;

async function connectTestDatabase() {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
}

async function clearTestDatabase() {
  await Promise.all(
    Object.values(mongoose.models).map((model) => model.deleteMany({})),
  );
}

async function closeTestDatabase() {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
}

async function createAccount(app, overrides = {}) {
  const credentials = {
    name: 'LinkTrack User',
    email: `user-${++accountSequence}@example.com`,
    password: 'strongpass123',
    ...overrides,
  };
  const response = await request(app).post('/api/auth/register').send(credentials);
  return { credentials, response, token: response.body.data?.token };
}

module.exports = {
  connectTestDatabase,
  clearTestDatabase,
  closeTestDatabase,
  createAccount,
};

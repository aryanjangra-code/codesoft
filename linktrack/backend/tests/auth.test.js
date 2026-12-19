const {
  connectTestDatabase,
  clearTestDatabase,
  closeTestDatabase,
} = require('./testHelpers');
const request = require('supertest');
const app = require('../src/app');

beforeAll(connectTestDatabase);
beforeEach(clearTestDatabase);
afterAll(closeTestDatabase);

describe('authentication API', () => {
  test('registers, signs in, and returns the authenticated user', async () => {
    const registration = await request(app).post('/api/auth/register').send({
      name: 'Jamie Link',
      email: 'JAMIE@example.com',
      password: 'securepass123',
    });

    expect(registration.status).toBe(201);
    expect(registration.body.data.user.email).toBe('jamie@example.com');
    expect(registration.body.data.user.passwordHash).toBeUndefined();
    expect(registration.body.data.token).toBeTruthy();

    const login = await request(app).post('/api/auth/login').send({
      email: 'jamie@example.com',
      password: 'securepass123',
    });
    expect(login.status).toBe(200);
    expect(login.body.data.token).toBeTruthy();

    const currentUser = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${login.body.data.token}`);
    expect(currentUser.status).toBe(200);
    expect(currentUser.body.data.user.name).toBe('Jamie Link');
  });

  test('rejects duplicate email and passwords without a letter or number', async () => {
    const account = {
      name: 'Jamie Link',
      email: 'duplicate@example.com',
      password: 'securepass123',
    };

    expect((await request(app).post('/api/auth/register').send(account)).status).toBe(201);
    expect((await request(app).post('/api/auth/register').send(account)).status).toBe(409);

    const shortPassword = await request(app).post('/api/auth/register').send({
      ...account,
      email: 'short@example.com',
      password: 'onlyletters',
    });
    expect(shortPassword.status).toBe(400);

    const noLetter = await request(app).post('/api/auth/register').send({
      ...account,
      email: 'numbers@example.com',
      password: '12345678',
    });
    expect(noLetter.status).toBe(400);
  });

  test('uses a generic login failure for unknown emails and incorrect passwords', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Jamie Link',
      email: 'jamie@example.com',
      password: 'securepass123',
    });

    const incorrectPassword = await request(app).post('/api/auth/login').send({
      email: 'jamie@example.com',
      password: 'wrongpass123',
    });
    const unknownEmail = await request(app).post('/api/auth/login').send({
      email: 'nobody@example.com',
      password: 'wrongpass123',
    });

    expect(incorrectPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(incorrectPassword.body.message).toBe(unknownEmail.body.message);
  });

  test('rejects missing and malformed authentication tokens', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    expect(
      (await request(app).get('/api/auth/me').set('Authorization', 'Bearer invalid')).status,
    ).toBe(401);
  });
});

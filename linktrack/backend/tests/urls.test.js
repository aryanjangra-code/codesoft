const {
  connectTestDatabase,
  clearTestDatabase,
  closeTestDatabase,
  createAccount,
} = require('./testHelpers');
const request = require('supertest');
const app = require('../src/app');
const shortCodeService = require('../src/services/shortCode.service');
const ClickEvent = require('../src/models/ClickEvent');
const env = require('../src/config/env');
const { normalizeUrl } = require('../src/utils/urlValidator');

beforeAll(connectTestDatabase);
beforeEach(clearTestDatabase);
afterEach(() => jest.restoreAllMocks());
afterAll(closeTestDatabase);

async function createLink(token, body = { originalUrl: 'https://example.com/articles' }) {
  return request(app).post('/api/urls').set('Authorization', `Bearer ${token}`).send(body);
}

describe('URL management API', () => {
  test('creates a normalized link for the authenticated user', async () => {
    const { token } = await createAccount(app);
    const response = await createLink(token, { originalUrl: ' HTTPS://Example.COM:443/path ' });

    expect(response.status).toBe(201);
    expect(response.body.data.originalUrl).toBe('https://example.com/path');
    expect(response.body.data.shortUrl).toMatch(/^http:\/\/localhost:5000\/[A-Za-z0-9_-]+$/);
    expect(response.body.data.clickCount).toBe(0);
    expect(response.body.data.isActive).toBe(true);
  });

  test.each([
    ['javascript scheme', 'javascript:alert(1)'],
    ['ftp scheme', 'ftp://example.com/file'],
    ['credentials', 'https://user:password@example.com/path'],
    ['too long', `https://example.com/${'x'.repeat(2048)}`],
    ['service address', 'http://localhost:5000/another-code'],
  ])('rejects an invalid destination (%s)', async (label, originalUrl) => {
    const { token } = await createAccount(app);
    const response = await createLink(token, { originalUrl });
    expect(response.status).toBe(400);
  });

  test.each([
    'http://localhost/private',
    'http://localhost./private',
    'http://127.0.0.1/private',
    'http://10.1.2.3/private',
    'http://172.20.1.1/private',
    'http://192.168.1.1/private',
    'http://169.254.1.1/private',
    'http://[::1]/private',
    'http://[::ffff:127.0.0.1]/private',
  ])('blocks local and private destinations in production (%s)', (originalUrl) => {
    expect(() =>
      normalizeUrl(originalUrl, { ...env, NODE_ENV: 'production' }),
    ).toThrow('Local and private network URLs are not allowed');
  });

  test('rejects a custom alias that is taken or reserved', async () => {
    const { token } = await createAccount(app);
    expect(
      (await createLink(token, { originalUrl: 'https://example.com/one', customAlias: 'my-link' }))
        .status,
    ).toBe(201);

    const duplicate = await createLink(token, {
      originalUrl: 'https://example.com/two',
      customAlias: 'my-link',
    });
    const reserved = await createLink(token, {
      originalUrl: 'https://example.com/three',
      customAlias: 'Admin',
    });

    expect(duplicate.status).toBe(409);
    expect(reserved.status).toBe(400);
  });

  test('retries a generated short-code collision once and stores the unique code', async () => {
    const { token } = await createAccount(app);
    await createLink(token, { originalUrl: 'https://example.com/existing', customAlias: 'DupCode' });

    const generator = jest
      .spyOn(shortCodeService, 'generateShortCode')
      .mockReturnValueOnce('DupCode')
      .mockReturnValueOnce('NewCode');

    const response = await createLink(token, { originalUrl: 'https://example.com/new' });
    expect(response.status).toBe(201);
    expect(response.body.data.shortCode).toBe('NewCode');
    expect(generator).toHaveBeenCalledTimes(2);
  });

  test('lists only the current user links and scopes reads, analytics, and deletes', async () => {
    const owner = await createAccount(app, { email: 'owner@example.com' });
    const stranger = await createAccount(app, { email: 'stranger@example.com' });
    const owned = await createLink(owner.token);
    await createLink(owner.token, { originalUrl: 'https://example.com/second' });
    await createLink(stranger.token, { originalUrl: 'https://example.net/private' });

    const list = await request(app)
      .get('/api/urls?sortBy=createdAt&order=asc&page=1&limit=1')
      .set('Authorization', `Bearer ${owner.token}`);
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.pagination.totalItems).toBe(2);
    expect(list.body.pagination.totalPages).toBe(2);

    const id = owned.body.data.id;
    for (const result of [
      request(app).get(`/api/urls/${id}`),
      request(app).get(`/api/urls/${id}/analytics`),
      request(app).delete(`/api/urls/${id}`),
    ]) {
      expect((await result.set('Authorization', `Bearer ${stranger.token}`)).status).toBe(404);
    }

    const search = await request(app)
      .get('/api/urls?search=private')
      .set('Authorization', `Bearer ${owner.token}`);
    expect(search.body.data).toHaveLength(0);
  });

  test('deletes an owned link and its click events', async () => {
    const { token } = await createAccount(app);
    const created = await createLink(token);
    await ClickEvent.create({ shortUrlId: created.body.data.id });
    const response = await request(app)
      .delete(`/api/urls/${created.body.data.id}`)
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(await ClickEvent.countDocuments({ shortUrlId: created.body.data.id })).toBe(0);
    expect((await request(app).get(`/api/urls/${created.body.data.id}`).set('Authorization', `Bearer ${token}`)).status).toBe(404);
  });

  test('rejects malformed Mongo identifiers before querying', async () => {
    const { token } = await createAccount(app);
    const response = await request(app)
      .get('/api/urls/not-an-object-id')
      .set('Authorization', `Bearer ${token}`);
    expect(response.status).toBe(400);
  });
});

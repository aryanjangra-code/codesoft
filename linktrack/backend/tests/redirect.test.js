const {
  connectTestDatabase,
  clearTestDatabase,
  closeTestDatabase,
  createAccount,
} = require('./testHelpers');
const request = require('supertest');
const app = require('../src/app');
const ClickEvent = require('../src/models/ClickEvent');
const ShortUrl = require('../src/models/ShortUrl');

beforeAll(connectTestDatabase);
beforeEach(clearTestDatabase);
afterEach(() => jest.restoreAllMocks());
afterAll(closeTestDatabase);

async function createOwnedLink() {
  const { token } = await createAccount(app);
  const created = await request(app)
    .post('/api/urls')
    .set('Authorization', `Bearer ${token}`)
    .send({ originalUrl: 'https://destination.example/path', customAlias: 'redirect-test' });
  return created.body.data;
}

describe('public redirects and analytics', () => {
  test('redirects with 302 and atomically updates the click counter and timestamp', async () => {
    const link = await createOwnedLink();
    const response = await request(app).get(`/${link.shortCode}`);

    expect(response.status).toBe(302);
    expect(response.headers.location).toBe('https://destination.example/path');
    const updated = await ShortUrl.findById(link.id);
    expect(updated.clickCount).toBe(1);
    expect(updated.lastClickedAt).toBeInstanceOf(Date);
  });

  test('returns a 404 for unknown, invalid, and deleted codes', async () => {
    expect((await request(app).get('/missing-code')).status).toBe(404);
    expect((await request(app).get('/bad%20code')).status).toBe(404);
    expect((await request(app).get('/x').set('Accept', 'text/html')).text).toContain('Link not found');

    const link = await createOwnedLink();
    await ShortUrl.deleteOne({ _id: link.id });
    expect((await request(app).get(`/${link.shortCode}`)).status).toBe(404);
  });

  test('returns analytics with UTC dates, correct totals, and zero-filled days', async () => {
    const { token } = await createAccount(app, { email: 'analytics-owner@example.com' });
    const created = await request(app)
      .post('/api/urls')
      .set('Authorization', `Bearer ${token}`)
      .send({ originalUrl: 'https://destination.example/analytics', customAlias: 'analytics' });
    const link = created.body.data;
    const shortUrl = await ShortUrl.findById(link.id);
    const today = new Date();
    const todayStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
    const twoDaysAgo = new Date(todayStart);
    twoDaysAgo.setUTCDate(twoDaysAgo.getUTCDate() - 2);
    const eightDaysAgo = new Date(todayStart);
    eightDaysAgo.setUTCDate(eightDaysAgo.getUTCDate() - 8);

    await ClickEvent.create([
      { shortUrlId: shortUrl._id, clickedAt: twoDaysAgo },
      { shortUrlId: shortUrl._id, clickedAt: new Date(twoDaysAgo.getTime() + 1000) },
      { shortUrlId: shortUrl._id, clickedAt: eightDaysAgo },
    ]);

    const response = await request(app)
      .get(`/api/urls/${link.id}/analytics?days=7`)
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.totalClicks).toBe(2);
    expect(response.body.data.clicksByDay).toHaveLength(7);
    expect(response.body.data.clicksByDay.reduce((sum, day) => sum + day.clicks, 0)).toBe(2);
    expect(response.body.data.clicksByDay.filter((day) => day.clicks === 0)).toHaveLength(6);
  });

  test('still redirects when click-event tracking fails', async () => {
    const link = await createOwnedLink();
    const logError = jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(ClickEvent, 'create').mockRejectedValue(new Error('test tracking failure'));

    const response = await request(app).get(`/${link.shortCode}`);
    await new Promise((resolve) => setImmediate(resolve));

    expect(response.status).toBe(302);
    expect(response.headers.location).toBe('https://destination.example/path');
    expect(logError).toHaveBeenCalledWith('Click tracking failed:', 'test tracking failure');
  });
});

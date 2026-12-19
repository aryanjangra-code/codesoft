# LinkTrack

LinkTrack is a self-hosted URL shortener with private link management and click analytics. The backend is an Express API backed by MongoDB; the frontend is plain HTML, CSS, and JavaScript with no build step.

## Features

- Account registration, login, and JWT-protected link management.
- Random seven-character base62 short codes and optional custom aliases.
- Search, sort, and paginated link lists scoped to the signed-in user.
- Public HTTP 302 redirects with atomic click counters.
- Daily UTC analytics without collecting IP addresses, user agents, or other visitor data.
- Responsive dashboard with copy links, delete confirmation, and a simple CSS bar chart.

## Stack

- Node.js 18+, Express 4, Mongoose, MongoDB
- JWT authentication with `jsonwebtoken` and `bcryptjs`
- Zod request validation, Helmet, CORS, Morgan, and express-rate-limit
- Jest, Supertest, and mongodb-memory-server
- Plain HTML, CSS, and browser JavaScript using `fetch()`

## Folder structure

```text
linktrack/
+-- backend/
|   +-- src/
|   |   +-- config/       # Environment validation and database connection
|   |   +-- controllers/  # HTTP request handlers
|   |   +-- middleware/   # Authentication, validation, limits, and errors
|   |   +-- models/       # Mongoose schemas
|   |   +-- routes/       # API and public redirect routes
|   |   +-- services/     # Auth, links, short codes, and analytics
|   |   +-- utils/        # API errors, async wrapper, URL validation
|   |   +-- app.js        # Express app (does not listen)
|   |   +-- server.js     # Connects to MongoDB, then starts HTTP server
|   +-- tests/
+-- frontend/
    +-- config.js
    +-- index.html
    +-- script.js
    +-- style.css
```

## Setup

1. Install and start MongoDB locally, or prepare a MongoDB connection string.
2. In a terminal, install the backend packages and make a local environment file:

   ```bash
   cd linktrack/backend
   npm install
   cp .env.example .env
   ```

3. Edit `.env` and set a private random `JWT_SECRET` of at least 32 characters. Keep `.env` local; it is ignored by Git.
4. Start the API:

   ```bash
   npm run dev
   ```

   The API listens on `http://localhost:5000` with the example configuration. It connects to MongoDB before accepting requests.

5. Serve `linktrack/frontend/` at `http://localhost:5500` using VS Code Live Server, or from the repository root run:

   ```bash
   python3 -m http.server 5500 --directory linktrack/frontend
   ```

6. Open the frontend at `http://localhost:5500`. `frontend/config.js` points it at `http://localhost:5000/api` by default. Change that value if the API runs elsewhere, and set `CLIENT_ORIGIN` to the exact frontend origin.

The backend has no compile step. Tests run from `linktrack/backend/`:

```bash
npm test
```

The test suite uses mongodb-memory-server and does not need a separate MongoDB service.

## Environment variables

| Variable | Required | Description | Example |
| --- | --- | --- | --- |
| `PORT` | No | HTTP port; defaults to `5000`. | `5000` |
| `MONGODB_URI` | Yes | MongoDB connection string. | `mongodb://127.0.0.1:27017/linktrack` |
| `JWT_SECRET` | Yes | Private signing secret, at least 32 characters. | Set a unique random value |
| `JWT_EXPIRES_IN` | Yes | JWT lifetime accepted by jsonwebtoken. | `1d` |
| `CLIENT_ORIGIN` | Yes | Exact frontend origin permitted by CORS. | `http://localhost:5500` |
| `BASE_URL` | Yes | Public origin used to construct short links. | `http://localhost:5000` |
| `NODE_ENV` | No | `development`, `test`, or `production`; defaults to `development`. | `development` |

`src/config/env.js` validates configuration on startup and reports invalid values before the API listens.

## API reference

All API responses are JSON. Error responses use `{ "success": false, "message": "...", "errors": [] }` when field details are available. Protected routes require `Authorization: Bearer <token>`.

### Health

`GET /api/health`

Response (`200`):

```json
{ "success": true, "message": "LinkTrack API is healthy" }
```

### Authentication

`POST /api/auth/register` creates an account. Passwords must be at least eight characters with a letter and a number.

```json
{
  "name": "Jamie Link",
  "email": "jamie@example.com",
  "password": "securepass123"
}
```

Response (`201`):

```json
{
  "success": true,
  "message": "Account created successfully",
  "data": {
    "user": {
      "id": "665f1a9c2c1234567890abcd",
      "name": "Jamie Link",
      "email": "jamie@example.com",
      "createdAt": "2025-01-10T12:00:00.000Z"
    },
    "token": "<jwt>"
  }
}
```

`POST /api/auth/login` takes `{ "email": "...", "password": "..." }`. It returns `200` with the same `data.user` and `data.token` fields as registration. Failed credentials always return the same `401` message.

`GET /api/auth/me` returns `200` with `{ "success": true, "data": { "user": { ... } } }` for a valid bearer token.

Authentication endpoints may also return `400` for invalid input, `409` for duplicate registration email, `401` for failed login or invalid token, and `429` when rate limited.

### Links

All `/api/urls` routes require authentication and only return or modify the signed-in user's links.

`POST /api/urls` creates a short link. `customAlias` is optional and must be 3-30 letters, numbers, underscores, or hyphens.

```json
{
  "originalUrl": "https://example.com/articles/long-title",
  "customAlias": "my-article"
}
```

Response (`201`):

```json
{
  "success": true,
  "data": {
    "id": "665f1a9c2c1234567890abcd",
    "originalUrl": "https://example.com/articles/long-title",
    "shortCode": "my-article",
    "shortUrl": "http://localhost:5000/my-article",
    "clickCount": 0,
    "createdAt": "2025-01-10T12:00:00.000Z",
    "isActive": true
  }
}
```

`GET /api/urls` lists links with optional `search`, `sortBy`, `order`, `page`, and `limit` query parameters. `search` matches the destination or short code; `sortBy` is `createdAt`, `clickCount`, or `lastClickedAt`; `order` is `asc` or `desc`; `limit` is capped at 50.

```json
{
  "success": true,
  "data": [
    {
      "id": "665f1a9c2c1234567890abcd",
      "originalUrl": "https://example.com/articles/long-title",
      "shortCode": "my-article",
      "shortUrl": "http://localhost:5000/my-article",
      "clickCount": 12,
      "createdAt": "2025-01-10T12:00:00.000Z",
      "isActive": true
    }
  ],
  "pagination": { "page": 1, "limit": 10, "totalItems": 1, "totalPages": 1 }
}
```

`GET /api/urls/:id` returns one owned link. `DELETE /api/urls/:id` returns `200` with `{ "success": true, "message": "Link deleted successfully" }`.

`GET /api/urls/:id/analytics?days=7` accepts `days` from 1 to 90 and returns daily UTC click totals, including zero-click dates:

```json
{
  "success": true,
  "data": {
    "totalClicks": 3,
    "lastClickedAt": "2025-01-10T12:00:00.000Z",
    "clicksByDay": [
      { "date": "2025-01-04", "clicks": 0 },
      { "date": "2025-01-05", "clicks": 1 }
    ],
    "createdAt": "2025-01-01T12:00:00.000Z"
  }
}
```

Link routes return `400` for invalid parameters or URLs, `401` for missing or invalid authentication, `404` when a link is missing or not owned by the user, `409` when a custom alias is taken, and `429` when the create limit is reached.

### Public redirects

`GET /:shortCode` is public. A known active code returns `302` with the destination in the `Location` header. Unknown, deleted, inactive, or malformed codes return `404` (an HTML message when the request explicitly accepts `text/html`, otherwise JSON). Redirect requests may return `429` when rate limited.

## Design and security decisions

- **302 redirects:** redirects are temporary so browsers do not cache them; repeat visits can be counted.
- **Privacy by design:** `ClickEvent` stores only the short-link ID and click timestamp. It does not collect an IP address, user agent, or other visitor data.
- **Collision handling:** random codes use cryptographic random bytes and rejection sampling to avoid base62 modulo bias. The unique MongoDB index is authoritative; generated-code inserts retry up to five times after a duplicate-key collision.
- **Aliases:** reserved paths are rejected. A taken alias returns `409`, including when concurrent requests race for it.
- **Deletion:** deleting a link hard-deletes it and its click-event records. Its code then returns `404`.
- **Destination validation:** only HTTP(S) URLs without credentials are allowed. The LinkTrack host is rejected to prevent loops; production also blocks localhost and specified private IP ranges.
- **Ownership:** every link list, read, delete, and analytics request is scoped by the authenticated user ID.
- **Rate limits:** authentication has a strict limit, link creation has a moderate limit, and redirects have a higher limit.

## Screenshots

TBD

## Live demo

TBD

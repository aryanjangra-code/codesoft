# TaskFlow

TaskFlow is a user-based task management app for organizing work by status, priority, and due date. Each account sees only its own tasks, with a dashboard for progress and deadlines.

## Features

- Register, sign in, and view the current account using JWT authentication.
- Create, view, edit, filter, search, sort, paginate, and delete personal tasks.
- Track pending, in-progress, and completed work with low, medium, or high priority.
- View dashboard totals, overdue work, and tasks due today.
- Use a responsive, keyboard-accessible single-page interface with inline validation and toast messages.
- Protect task ownership, validate API input, rate-limit authentication, and return consistent JSON errors.

## Tech stack

- **Backend:** Node.js 18+, Express 4, MongoDB, Mongoose, JWT, bcryptjs, Zod, Helmet, CORS, Morgan, express-rate-limit, dotenv.
- **Frontend:** HTML, CSS, and vanilla JavaScript modules using `fetch()`.
- **Testing:** Jest, Supertest, and mongodb-memory-server.

## Folder structure

```text
taskflow/
├── backend/
│   ├── src/
│   │   ├── config/       # Environment validation and MongoDB connection
│   │   ├── controllers/  # HTTP request/response handlers
│   │   ├── middleware/   # Authentication, validation, errors, rate limits
│   │   ├── models/       # Mongoose User and Task models
│   │   ├── routes/       # Auth, task, and dashboard endpoints
│   │   ├── services/     # Database queries and business logic
│   │   ├── utils/        # API errors and async handler
│   │   ├── app.js        # Express app without a listen call
│   │   └── server.js     # Database connection and HTTP startup
│   └── tests/            # Auth and task/dashboard API tests
└── frontend/
    ├── config.js         # API base URL
    ├── index.html
    ├── script.js
    └── style.css
```

## Prerequisites

- Node.js 18 or newer and npm.
- A running MongoDB instance, local or hosted.
- A modern browser. Python 3 or the VS Code Live Server extension can serve the static frontend.

## Setup

1. Start MongoDB and open a terminal in `Task flow/taskflow/backend`.
2. Install backend dependencies:

   ```sh
   npm install
   ```

3. Create a local environment file and edit its values:

   ```sh
   cp .env.example .env
   ```

   Set `MONGODB_URI` to your MongoDB connection string and replace `JWT_SECRET` with a private random value of at least 32 characters. Do not commit `.env`.

4. Start the API in a terminal:

   ```sh
   npm run dev
   ```

5. In another terminal, serve the frontend from its directory:

   ```sh
   cd "Task flow/taskflow/frontend"
   python3 -m http.server 5500 --bind 127.0.0.1
   ```

6. Open `http://localhost:5500`. The default frontend API address is `http://localhost:5000/api`; the backend's `CLIENT_ORIGIN` must match the frontend origin (`http://localhost:5500` by default).

The API also has a production start command, `npm start`. The backend connects to MongoDB before it starts listening.

## Environment variables

| Variable | Required | Description | Example |
| --- | --- | --- | --- |
| `PORT` | Yes | HTTP port for the API, from 1 to 65535. | `5000` |
| `MONGODB_URI` | Yes | MongoDB connection URI. | `mongodb://127.0.0.1:27017/taskflow` |
| `JWT_SECRET` | Yes | Private signing secret, at least 32 characters. | Set a private random value |
| `JWT_EXPIRES_IN` | Yes | Token lifetime in a jsonwebtoken duration format. | `1d` |
| `CLIENT_ORIGIN` | Yes | Exact frontend origin allowed by CORS; no wildcard. | `http://localhost:5500` |
| `NODE_ENV` | Yes | Runtime mode: `development`, `test`, or `production`. | `development` |

## Run and test commands

Run these commands from `Task flow/taskflow/backend`:

| Command | Purpose |
| --- | --- |
| `npm install` | Install the backend and test dependencies. |
| `npm run dev` | Start the API with nodemon. |
| `npm start` | Start the API. |
| `npm test` | Run the Jest/Supertest suite with mongodb-memory-server. |

The API health check is `GET http://localhost:5000/api/health`.

## API reference

All API responses are JSON except `DELETE /api/tasks/:id`, which succeeds with an empty `204 No Content` response. Protected endpoints require:

```http
Authorization: Bearer <token>
```

Validation errors return `400`; errors use the shape `{"success":false,"message":"...","errors":[{"field":"...","message":"..."}]}` when field details are available.

### Authentication

#### `POST /api/auth/register`

- **Auth:** None.
- **Request body:**

  ```json
  {
    "name": "Alex Student",
    "email": "alex@example.com",
    "password": "student123"
  }
  ```

- **Example response (`201`):**

  ```json
  {
    "user": {
      "id": "507f1f77bcf86cd799439011",
      "name": "Alex Student",
      "email": "alex@example.com"
    },
    "token": "<signed-jwt>"
  }
  ```

- **Status codes:** `201` created, `400` invalid input, `409` email already registered, `429` rate limit exceeded.

#### `POST /api/auth/login`

- **Auth:** None.
- **Request body:** `{"email":"alex@example.com","password":"student123"}`.
- **Example response (`200`):** Same user-and-token shape as registration.
- **Status codes:** `200` signed in, `400` invalid input, `401` invalid email or password, `429` rate limit exceeded.

#### `GET /api/auth/me`

- **Auth:** Bearer token.
- **Request body:** None.
- **Example response (`200`):** `{"user":{"id":"507f1f77bcf86cd799439011","name":"Alex Student","email":"alex@example.com"}}`.
- **Status codes:** `200` current user, `401` missing/invalid token or deleted account.

### Tasks

#### `GET /api/tasks`

- **Auth:** Bearer token.
- **Request body:** None. Optional query parameters: `status` (`pending`, `in_progress`, `completed`), `priority` (`low`, `medium`, `high`), `search` (title or description, case-insensitive), `sortBy` (`createdAt`, `dueDate`, `priority`, `title`), `order` (`asc`, `desc`), `page` (default `1`), `limit` (default `10`, maximum `50`).
- **Example response (`200`):**

  ```json
  {
    "data": [
      {
        "id": "507f1f77bcf86cd799439012",
        "title": "Prepare interview",
        "description": "Review API design",
        "status": "pending",
        "priority": "high",
        "dueDate": null,
        "createdAt": "2026-01-15T10:00:00.000Z",
        "updatedAt": "2026-01-15T10:00:00.000Z"
      }
    ],
    "pagination": { "page": 1, "limit": 10, "total": 1, "totalPages": 1 }
  }
  ```

- **Status codes:** `200` results, `400` invalid query, `401` missing/invalid token.

#### `POST /api/tasks`

- **Auth:** Bearer token.
- **Request body:** `title` is required; `description`, `status`, `priority`, and `dueDate` are optional. Defaults are empty description, `pending`, and `medium`. A date-only due date (`YYYY-MM-DD`) is stored as the end of that day in UTC; an ISO datetime is kept as supplied. Dashboard due-today boundaries use UTC.

  ```json
  {
    "title": "Prepare interview",
    "description": "Review API design",
    "status": "pending",
    "priority": "high",
    "dueDate": "2026-01-20"
  }
  ```

- **Example response (`201`):** `{"task":{"id":"507f1f77bcf86cd799439012","title":"Prepare interview","description":"Review API design","status":"pending","priority":"high","dueDate":"2026-01-20T23:59:59.999Z","createdAt":"2026-01-15T10:00:00.000Z","updatedAt":"2026-01-15T10:00:00.000Z"}}`.
- **Status codes:** `201` created, `400` invalid/unknown fields, `401` missing/invalid token.

#### `GET /api/tasks/:id`

- **Auth:** Bearer token.
- **Request body:** None. Replace `:id` with the task's 24-character MongoDB ObjectId.
- **Example response (`200`):** `{"task":{"id":"507f1f77bcf86cd799439012","title":"Prepare interview","description":"","status":"pending","priority":"medium","dueDate":null,"createdAt":"2026-01-15T10:00:00.000Z","updatedAt":"2026-01-15T10:00:00.000Z"}}`.
- **Status codes:** `200` found, `400` invalid ID, `401` missing/invalid token, `404` not found or not owned by the account.

#### `PATCH /api/tasks/:id`

- **Auth:** Bearer token.
- **Request body:** A non-empty subset of the fields accepted by `POST /api/tasks`. Unknown fields are rejected. Set `dueDate` to `null` to clear it.
- **Example request body:** `{"status":"completed"}`.
- **Example response (`200`):** `{"task":{"id":"507f1f77bcf86cd799439012","title":"Prepare interview","description":"","status":"completed","priority":"medium","dueDate":null,"createdAt":"2026-01-15T10:00:00.000Z","updatedAt":"2026-01-15T10:10:00.000Z"}}`.
- **Status codes:** `200` updated, `400` invalid ID/body, `401` missing/invalid token, `404` not found or not owned by the account.

#### `DELETE /api/tasks/:id`

- **Auth:** Bearer token.
- **Request body:** None.
- **Example response (`204`):** Empty response body.
- **Status codes:** `204` deleted, `400` invalid ID, `401` missing/invalid token, `404` not found or not owned by the account.

### Dashboard

#### `GET /api/dashboard/summary`

- **Auth:** Bearer token.
- **Request body:** None.
- **Example response (`200`):**

  ```json
  {
    "total": 12,
    "pending": 5,
    "in_progress": 3,
    "completed": 4,
    "overdue": 2,
    "dueToday": 1
  }
  ```

- **Status codes:** `200` summary, `401` missing/invalid token.

### Health

#### `GET /api/health`

- **Auth:** None.
- **Request body:** None.
- **Example response (`200`):** `{"status":"ok"}`.
- **Status codes:** `200` API process is responding.

## Screenshots

TBD

## Live demo

TBD

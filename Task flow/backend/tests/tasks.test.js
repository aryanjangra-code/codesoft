const request = require("supertest");
const app = require("../src/app");
const Task = require("../src/models/Task");
const {
  connectTestDatabase,
  clearTestDatabase,
  disconnectTestDatabase,
  createTestUser,
} = require("./helpers");

beforeAll(connectTestDatabase);
afterEach(clearTestDatabase);
afterAll(disconnectTestDatabase);

describe("tasks API", () => {
  test("creates, reads, updates, and deletes a task", async () => {
    const { user, token } = await createTestUser("Alex Student", "alex@example.com");
    const auth = { Authorization: `Bearer ${token}` };

    const created = await request(app)
      .post("/api/tasks")
      .set(auth)
      .send({ title: "  Prepare interview  ", description: "Practice API design" })
      .expect(201);
    expect(created.body.task).toMatchObject({
      id: expect.any(String),
      title: "Prepare interview",
      description: "Practice API design",
      status: "pending",
      priority: "medium",
    });

    const taskId = created.body.task.id;
    const read = await request(app)
      .get(`/api/tasks/${taskId}`)
      .set(auth)
      .expect(200);
    expect(read.body.task.id).toBe(taskId);

    const updated = await request(app)
      .patch(`/api/tasks/${taskId}`)
      .set(auth)
      .send({ status: "in_progress", priority: "high" })
      .expect(200);
    expect(updated.body.task).toMatchObject({
      status: "in_progress",
      priority: "high",
    });

    await request(app).delete(`/api/tasks/${taskId}`).set(auth).expect(204);
    await request(app).get(`/api/tasks/${taskId}`).set(auth).expect(404);
    expect(await Task.countDocuments({ userId: user._id })).toBe(0);
  });

  test("does not allow another user to read, update, or delete a task", async () => {
    const owner = await createTestUser("Owner User", "owner@example.com");
    const other = await createTestUser("Other User", "other@example.com");
    const created = await request(app)
      .post("/api/tasks")
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ title: "Private task" })
      .expect(201);
    const taskId = created.body.task.id;

    await request(app)
      .get(`/api/tasks/${taskId}`)
      .set("Authorization", `Bearer ${other.token}`)
      .expect(404);
    await request(app)
      .patch(`/api/tasks/${taskId}`)
      .set("Authorization", `Bearer ${other.token}`)
      .send({ title: "Changed by another user" })
      .expect(404);
    await request(app)
      .delete(`/api/tasks/${taskId}`)
      .set("Authorization", `Bearer ${other.token}`)
      .expect(404);

    expect(await Task.countDocuments({ _id: taskId, userId: owner.user._id })).toBe(1);
  });

  test("rejects invalid input and malformed task IDs", async () => {
    const { token } = await createTestUser("Alex Student", "alex@example.com");
    const auth = { Authorization: `Bearer ${token}` };

    await request(app)
      .post("/api/tasks")
      .set(auth)
      .send({ title: " " })
      .expect(400);
    await request(app)
      .post("/api/tasks")
      .set(auth)
      .send({ title: "Valid title", unexpected: true })
      .expect(400);
    await request(app)
      .patch("/api/tasks/507f1f77bcf86cd799439011")
      .set(auth)
      .send({ unrecognized: "field" })
      .expect(400);
    await request(app).get("/api/tasks/not-an-object-id").set(auth).expect(400);
    await request(app).patch("/api/tasks/not-an-object-id").set(auth).send({ title: "x" }).expect(400);
    await request(app)
      .get("/api/tasks")
      .set(auth)
      .query({ limit: 51 })
      .expect(400);
  });

  test("filters, searches case-insensitively, sorts by logical priority, and paginates", async () => {
    const { token } = await createTestUser("Alex Student", "alex@example.com");
    const auth = { Authorization: `Bearer ${token}` };
    const tasks = [
      { title: "Alpha Find", status: "pending", priority: "low" },
      { title: "Find Beta", status: "pending", priority: "high" },
      { title: "find Gamma", status: "completed", priority: "medium" },
      { title: "Other task", status: "in_progress", priority: "high" },
    ];

    for (const task of tasks) {
      await request(app).post("/api/tasks").set(auth).send(task).expect(201);
    }

    const search = await request(app)
      .get("/api/tasks")
      .set(auth)
      .query({ search: "FIND" })
      .expect(200);
    expect(search.body.data).toHaveLength(3);

    const filtered = await request(app)
      .get("/api/tasks")
      .set(auth)
      .query({ status: "pending", priority: "high", limit: 1 })
      .expect(200);
    expect(filtered.body.data).toHaveLength(1);
    expect(filtered.body.data[0].title).toBe("Find Beta");
    expect(filtered.body.pagination).toEqual({
      page: 1,
      limit: 1,
      total: 1,
      totalPages: 1,
    });

    const priority = await request(app)
      .get("/api/tasks")
      .set(auth)
      .query({ sortBy: "priority", order: "desc" })
      .expect(200);
    expect(priority.body.data.map((task) => task.priority)).toEqual([
      "high",
      "high",
      "medium",
      "low",
    ]);

    const page = await request(app)
      .get("/api/tasks")
      .set(auth)
      .query({ sortBy: "title", order: "asc", page: 2, limit: 2 })
      .expect(200);
    expect(page.body.pagination).toEqual({
      page: 2,
      limit: 2,
      total: 4,
      totalPages: 2,
    });
    expect(page.body.data).toHaveLength(2);
  });

  test("returns dashboard counts including overdue and due-today tasks", async () => {
    const { token } = await createTestUser("Alex Student", "alex@example.com");
    const auth = { Authorization: `Bearer ${token}` };
    const today = new Date();
    const dateString = (offset) => {
      const date = new Date(
        Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + offset)
      );
      return date.toISOString().slice(0, 10);
    };

    const tasks = [
      { title: "Late pending", status: "pending", dueDate: dateString(-1) },
      { title: "Due today", status: "in_progress", dueDate: dateString(0) },
      { title: "Completed late", status: "completed", dueDate: dateString(-2) },
      { title: "Upcoming", status: "pending", dueDate: dateString(2) },
    ];

    for (const task of tasks) {
      await request(app).post("/api/tasks").set(auth).send(task).expect(201);
    }

    const response = await request(app)
      .get("/api/dashboard/summary")
      .set(auth)
      .expect(200);
    expect(response.body).toEqual({
      total: 4,
      pending: 2,
      in_progress: 1,
      completed: 1,
      overdue: 1,
      dueToday: 1,
    });
  });
});

const request = require("supertest");
const User = require("../src/models/User");
const app = require("../src/app");
const {
  connectTestDatabase,
  clearTestDatabase,
  disconnectTestDatabase,
} = require("./helpers");

beforeAll(connectTestDatabase);
afterEach(clearTestDatabase);
afterAll(disconnectTestDatabase);

describe("authentication", () => {
  const credentials = {
    name: "  Alex Student  ",
    email: "  ALEX@example.com ",
    password: "student123",
  };

  test("registers a user and returns a token without the password hash", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send(credentials)
      .expect(201);

    expect(response.body.user).toEqual({
      id: expect.any(String),
      name: "Alex Student",
      email: "alex@example.com",
    });
    expect(response.body.token).toEqual(expect.any(String));
    expect(response.body).not.toHaveProperty("passwordHash");

    const savedUser = await User.findOne({ email: "alex@example.com" }).select(
      "+passwordHash"
    );
    expect(savedUser.passwordHash).not.toBe(credentials.password);
    expect(savedUser.passwordHash).toMatch(/^\$2[aby]\$/);
  });

  test("rejects duplicate email addresses with 409", async () => {
    await request(app).post("/api/auth/register").send(credentials).expect(201);
    const response = await request(app)
      .post("/api/auth/register")
      .send({ ...credentials, email: "alex@example.com" })
      .expect(409);

    expect(response.body).toMatchObject({
      success: false,
      message: "An account with this email already exists",
    });
  });

  test("rejects invalid registration data with field errors", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({ name: "A", email: "not-an-email", password: "short" })
      .expect(400);

    expect(response.body.success).toBe(false);
    expect(response.body.errors.length).toBeGreaterThan(0);
  });

  test("logs in with normalized email", async () => {
    await request(app).post("/api/auth/register").send(credentials).expect(201);

    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: " ALEX@EXAMPLE.COM ", password: "student123" })
      .expect(200);

    expect(response.body.user.email).toBe("alex@example.com");
    expect(response.body.token).toEqual(expect.any(String));
  });

  test.each([
    ["unknown email", "unknown@example.com", "student123"],
    ["wrong password", "alex@example.com", "wrongpass1"],
  ])("returns the same generic error for %s", async (label, email, password) => {
    await request(app).post("/api/auth/register").send(credentials).expect(201);

    const response = await request(app)
      .post("/api/auth/login")
      .send({ email, password })
      .expect(401);

    expect(response.body.message).toBe("Invalid email or password");
  });

  test("protects the current-user endpoint from missing and invalid tokens", async () => {
    await request(app).get("/api/auth/me").expect(401);
    await request(app)
      .get("/api/auth/me")
      .set("Authorization", "Bearer not-a-valid-token")
      .expect(401);
  });

  test("returns the current user and rejects tokens for deleted users", async () => {
    const registered = await request(app)
      .post("/api/auth/register")
      .send(credentials)
      .expect(201);

    const me = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${registered.body.token}`)
      .expect(200);
    expect(me.body.user).toEqual(registered.body.user);

    await User.findByIdAndDelete(registered.body.user.id);
    await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${registered.body.token}`)
      .expect(401);
  });
});

const express = require("express");
const { z } = require("zod");
const authController = require("../controllers/auth.controller");
const authenticate = require("../middleware/auth");
const { authRateLimiter } = require("../middleware/rateLimiter");
const { validate } = require("../middleware/validate");

const router = express.Router();

const registerSchema = z
  .object({
    name: z.string().trim().min(2).max(50),
    email: z.string().trim().email().transform((email) => email.toLowerCase()),
    password: z
      .string()
      .min(8)
      .regex(/[A-Za-z]/, "Password must include a letter")
      .regex(/[0-9]/, "Password must include a number"),
  })
  .strict();

const loginSchema = z
  .object({
    email: z.string().trim().email().transform((email) => email.toLowerCase()),
    password: z.string().min(1),
  })
  .strict();

router.post(
  "/register",
  authRateLimiter,
  validate({ body: registerSchema }),
  authController.register
);
router.post(
  "/login",
  authRateLimiter,
  validate({ body: loginSchema }),
  authController.login
);
router.get("/me", authenticate, authController.getCurrentUser);

module.exports = router;

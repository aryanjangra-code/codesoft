const authService = require("../services/auth.service");
const asyncHandler = require("../utils/asyncHandler");

function serializeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
  };
}

const register = asyncHandler(async (req, res) => {
  const { user, token } = await authService.register(req.validated.body);
  res.status(201).json({ user: serializeUser(user), token });
});

const login = asyncHandler(async (req, res) => {
  const { user, token } = await authService.login(req.validated.body);
  res.status(200).json({ user: serializeUser(user), token });
});

const getCurrentUser = asyncHandler(async (req, res) => {
  res.status(200).json({ user: serializeUser(req.user) });
});

module.exports = { register, login, getCurrentUser };

const taskService = require("../services/task.service");
const asyncHandler = require("../utils/asyncHandler");

const getSummary = asyncHandler(async (req, res) => {
  const summary = await taskService.getDashboardSummary(req.user._id);
  res.status(200).json(summary);
});

module.exports = { getSummary };

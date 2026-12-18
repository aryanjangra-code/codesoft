const taskService = require("../services/task.service");
const asyncHandler = require("../utils/asyncHandler");

const listTasks = asyncHandler(async (req, res) => {
  const result = await taskService.listTasks(req.user._id, req.validated.query);
  res.status(200).json(result);
});

const createTask = asyncHandler(async (req, res) => {
  const task = await taskService.createTask(req.user._id, req.validated.body);
  res.status(201).json({ task });
});

const getTask = asyncHandler(async (req, res) => {
  const task = await taskService.getTask(
    req.user._id,
    req.validated.params.id
  );
  res.status(200).json({ task });
});

const updateTask = asyncHandler(async (req, res) => {
  const task = await taskService.updateTask(
    req.user._id,
    req.validated.params.id,
    req.validated.body
  );
  res.status(200).json({ task });
});

const deleteTask = asyncHandler(async (req, res) => {
  await taskService.deleteTask(req.user._id, req.validated.params.id);
  res.status(204).end();
});

module.exports = { listTasks, createTask, getTask, updateTask, deleteTask };

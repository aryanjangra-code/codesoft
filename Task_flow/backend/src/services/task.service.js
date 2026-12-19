const mongoose = require("mongoose");
const Task = require("../models/Task");
const ApiError = require("../utils/ApiError");

function serializeTask(task) {
  return {
    id: String(task._id),
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    dueDate: task.dueDate || null,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
  };
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildTaskFilter(userId, filters) {
  const filter = { userId };

  if (filters.status) filter.status = filters.status;
  if (filters.priority) filter.priority = filters.priority;
  if (filters.search) {
    const search = new RegExp(escapeRegex(filters.search), "i");
    filter.$or = [{ title: search }, { description: search }];
  }

  return filter;
}

async function listTasks(userId, options) {
  const { page, limit, sortBy, order } = options;
  const filter = buildTaskFilter(userId, options);
  const direction = order === "asc" ? 1 : -1;
  const sort = { [sortBy]: direction };
  if (sortBy !== "createdAt") {
    sort.createdAt = -1;
  }
  sort._id = -1;
  const pipeline = [{ $match: filter }];

  if (sortBy === "priority") {
    pipeline.push({
      $addFields: {
        priorityRank: {
          $switch: {
            branches: [
              { case: { $eq: ["$priority", "low"] }, then: 1 },
              { case: { $eq: ["$priority", "medium"] }, then: 2 },
              { case: { $eq: ["$priority", "high"] }, then: 3 },
            ],
            default: 0,
          },
        },
      },
    });
    pipeline.push({
      $sort: { priorityRank: direction, createdAt: -1, _id: -1 },
    });
  } else {
    pipeline.push({ $sort: sort });
  }

  pipeline.push(
    { $skip: (page - 1) * limit },
    { $limit: limit },
    { $project: { priorityRank: 0 } }
  );

  const [tasks, total] = await Promise.all([
    Task.aggregate(pipeline),
    Task.countDocuments(filter),
  ]);

  return {
    data: tasks.map(serializeTask),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

async function createTask(userId, data) {
  const task = await Task.create({ ...data, userId });
  return serializeTask(task);
}

async function getTask(userId, taskId) {
  const task = await Task.findOne({ _id: taskId, userId });
  if (!task) {
    throw new ApiError(404, "Task not found");
  }

  return serializeTask(task);
}

async function updateTask(userId, taskId, updates) {
  const task = await Task.findOneAndUpdate(
    { _id: taskId, userId },
    { $set: updates },
    { new: true, runValidators: true }
  );
  if (!task) {
    throw new ApiError(404, "Task not found");
  }

  return serializeTask(task);
}

async function deleteTask(userId, taskId) {
  const result = await Task.deleteOne({ _id: taskId, userId });
  if (result.deletedCount === 0) {
    throw new ApiError(404, "Task not found");
  }
}

async function getDashboardSummary(userId) {
  const now = new Date();
  const startOfToday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
  const startOfTomorrow = new Date(startOfToday);
  startOfTomorrow.setUTCDate(startOfTomorrow.getUTCDate() + 1);

  const [summary] = await Task.aggregate([
    { $match: { userId: new mongoose.Types.ObjectId(userId) } },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        pending: {
          $sum: { $cond: [{ $eq: ["$status", "pending"] }, 1, 0] },
        },
        in_progress: {
          $sum: { $cond: [{ $eq: ["$status", "in_progress"] }, 1, 0] },
        },
        completed: {
          $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] },
        },
        overdue: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $lt: ["$dueDate", now] },
                  { $ne: ["$status", "completed"] },
                ],
              },
              1,
              0,
            ],
          },
        },
        dueToday: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $gte: ["$dueDate", startOfToday] },
                  { $lt: ["$dueDate", startOfTomorrow] },
                ],
              },
              1,
              0,
            ],
          },
        },
      },
    },
    { $project: { _id: 0 } },
  ]);

  return (
    summary || {
      total: 0,
      pending: 0,
      in_progress: 0,
      completed: 0,
      overdue: 0,
      dueToday: 0,
    }
  );
}

module.exports = {
  listTasks,
  createTask,
  getTask,
  updateTask,
  deleteTask,
  getDashboardSummary,
};

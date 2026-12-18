const express = require("express");
const { z } = require("zod");
const taskController = require("../controllers/task.controller");
const authenticate = require("../middleware/auth");
const { validate } = require("../middleware/validate");

const router = express.Router();
const statuses = ["pending", "in_progress", "completed"];
const priorities = ["low", "medium", "high"];
const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return (
      !Number.isNaN(date.getTime()) &&
      date.toISOString().slice(0, 10) === value
    );
  })
  .transform((value) => new Date(`${value}T23:59:59.999Z`));
const dateTime = z
  .string()
  .datetime({ offset: true })
  .transform((value) => new Date(value));
const dueDate = z.union([dateOnly, dateTime]);

const taskFields = {
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(1000).optional(),
  status: z.enum(statuses),
  priority: z.enum(priorities),
  dueDate: z.union([dueDate, z.null()]),
};

const createTaskSchema = z
  .object({
    title: taskFields.title,
    description: taskFields.description,
    status: taskFields.status.optional(),
    priority: taskFields.priority.optional(),
    dueDate: taskFields.dueDate.optional(),
  })
  .strict();

const updateTaskSchema = z
  .object(taskFields)
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update",
  });

const objectIdSchema = z
  .string()
  .refine((value) => /^[a-f\d]{24}$/i.test(value), "Invalid task ID");

const taskIdParams = z.object({ id: objectIdSchema }).strict();
const listQuery = z
  .object({
    status: z.enum(statuses).optional(),
    priority: z.enum(priorities).optional(),
    search: z.string().trim().min(1).max(100).optional(),
    sortBy: z
      .enum(["createdAt", "dueDate", "priority", "title"])
      .default("createdAt"),
    order: z.enum(["asc", "desc"]).default("desc"),
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(50).default(10),
  })
  .strict();

router.use(authenticate);
router.get("/", validate({ query: listQuery }), taskController.listTasks);
router.post("/", validate({ body: createTaskSchema }), taskController.createTask);
router.get("/:id", validate({ params: taskIdParams }), taskController.getTask);
router.patch(
  "/:id",
  validate({ params: taskIdParams, body: updateTaskSchema }),
  taskController.updateTask
);
router.delete("/:id", validate({ params: taskIdParams }), taskController.deleteTask);

module.exports = router;

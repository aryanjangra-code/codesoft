import { API_BASE_URL } from "./config.js";

const TOKEN_KEY = "taskflow_token";
const elements = {
  authView: document.querySelector("#authView"),
  appView: document.querySelector("#appView"),
  authForm: document.querySelector("#authForm"),
  authTitle: document.querySelector("#authTitle"),
  authSubtitle: document.querySelector("#authSubtitle"),
  authName: document.querySelector("#authName"),
  registerNameField: document.querySelector("#registerNameField"),
  authEmail: document.querySelector("#authEmail"),
  authPassword: document.querySelector("#authPassword"),
  passwordHint: document.querySelector("#passwordHint"),
  authFormError: document.querySelector("#authFormError"),
  authSubmit: document.querySelector("#authSubmit"),
  authSwitchText: document.querySelector("#authSwitchText"),
  authModeToggle: document.querySelector("#authModeToggle"),
  userGreeting: document.querySelector("#userGreeting"),
  logoutButton: document.querySelector("#logoutButton"),
  addTaskButton: document.querySelector("#addTaskButton"),
  summaryTotal: document.querySelector("#summaryTotal"),
  summaryPending: document.querySelector("#summaryPending"),
  summaryInProgress: document.querySelector("#summaryInProgress"),
  summaryCompleted: document.querySelector("#summaryCompleted"),
  summaryOverdue: document.querySelector("#summaryOverdue"),
  summaryDueToday: document.querySelector("#summaryDueToday"),
  filtersForm: document.querySelector("#filtersForm"),
  searchInput: document.querySelector("#searchInput"),
  statusFilter: document.querySelector("#statusFilter"),
  priorityFilter: document.querySelector("#priorityFilter"),
  sortFilter: document.querySelector("#sortFilter"),
  orderButton: document.querySelector("#orderButton"),
  orderLabel: document.querySelector("#orderLabel"),
  orderIcon: document.querySelector("#orderIcon"),
  taskList: document.querySelector("#taskList"),
  pagination: document.querySelector("#pagination"),
  paginationInfo: document.querySelector("#paginationInfo"),
  previousPage: document.querySelector("#previousPage"),
  nextPage: document.querySelector("#nextPage"),
  taskDialog: document.querySelector("#taskDialog"),
  taskForm: document.querySelector("#taskForm"),
  taskDialogTitle: document.querySelector("#taskDialogTitle"),
  closeDialogButton: document.querySelector("#closeDialogButton"),
  cancelDialogButton: document.querySelector("#cancelDialogButton"),
  taskTitle: document.querySelector("#taskTitle"),
  taskDescription: document.querySelector("#taskDescription"),
  taskStatus: document.querySelector("#taskStatus"),
  taskPriority: document.querySelector("#taskPriority"),
  taskDueDate: document.querySelector("#taskDueDate"),
  taskFormError: document.querySelector("#taskFormError"),
  saveTaskButton: document.querySelector("#saveTaskButton"),
  toast: document.querySelector("#toast"),
};

const state = {
  isRegistering: false,
  user: null,
  tasks: [],
  page: 1,
  totalPages: 0,
  total: 0,
  order: "desc",
  editingTaskId: null,
  toastTimer: null,
  searchTimer: null,
};

class ApiRequestError extends Error {
  constructor(message, status, errors = []) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.errors = errors;
  }
}

function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

function showAuth() {
  elements.appView.hidden = true;
  elements.authView.hidden = false;
}

function showApp() {
  elements.authView.hidden = true;
  elements.appView.hidden = false;
}

function showToast(message, isError = false) {
  window.clearTimeout(state.toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.toggle("is-error", isError);
  elements.toast.classList.add("is-visible");
  state.toastTimer = window.setTimeout(() => {
    elements.toast.classList.remove("is-visible");
  }, 3200);
}

function invalidateSession() {
  localStorage.removeItem(TOKEN_KEY);
  state.user = null;
  showAuth();
}

async function api(path, options = {}) {
  const headers = new Headers(options.headers || {});
  const token = getToken();

  if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    invalidateSession();
  }

  const payload = response.status === 204 ? null : await response.json();
  if (!response.ok) {
    throw new ApiRequestError(
      payload?.message || "The request could not be completed.",
      response.status,
      payload?.errors || []
    );
  }

  return payload;
}

function clearFieldErrors(form) {
  form.querySelectorAll("[data-error-for]").forEach((errorElement) => {
    errorElement.textContent = "";
  });
  const formError = form.querySelector(".form-error");
  if (formError) {
    formError.textContent = "";
  }
}

function showFieldErrors(form, errors) {
  let hasUnmappedError = false;
  errors.forEach((error) => {
    const target = form.querySelector(`[data-error-for="${CSS.escape(error.field)}"]`);
    if (target) {
      target.textContent = error.message;
    } else {
      hasUnmappedError = true;
    }
  });

  if (hasUnmappedError) {
    const formError = form.querySelector(".form-error");
    if (formError) {
      formError.textContent = "Please review the highlighted information and try again.";
    }
  }
}

function setAuthMode(isRegistering) {
  state.isRegistering = isRegistering;
  elements.registerNameField.hidden = !isRegistering;
  elements.authName.required = isRegistering;
  elements.authName.autocomplete = isRegistering ? "name" : "off";
  elements.authPassword.autocomplete = isRegistering
    ? "new-password"
    : "current-password";
  elements.authPassword.minLength = isRegistering ? 8 : 1;
  elements.passwordHint.hidden = !isRegistering;
  elements.authTitle.textContent = isRegistering ? "Create your account" : "Welcome back";
  elements.authSubtitle.textContent = isRegistering
    ? "Start with a clear view of your tasks."
    : "Sign in to pick up where you left off.";
  elements.authSubmit.textContent = isRegistering ? "Create account" : "Sign in";
  elements.authSwitchText.textContent = isRegistering
    ? "Already have an account?"
    : "New to TaskFlow?";
  elements.authModeToggle.textContent = isRegistering ? "Sign in" : "Create an account";
  elements.authForm.reset();
  clearFieldErrors(elements.authForm);
}

function setAuthLoading(isLoading) {
  elements.authSubmit.disabled = isLoading;
  elements.authSubmit.textContent = isLoading
    ? "Please wait…"
    : state.isRegistering
      ? "Create account"
      : "Sign in";
}

async function handleAuthSubmit(event) {
  event.preventDefault();
  clearFieldErrors(elements.authForm);

  const name = elements.authName.value.trim();
  const email = elements.authEmail.value.trim();
  const password = elements.authPassword.value;
  const errors = [];

  if (state.isRegistering && (name.length < 2 || name.length > 50)) {
    errors.push({ field: "name", message: "Name must be between 2 and 50 characters." });
  }
  if (!elements.authEmail.validity.valid) {
    errors.push({ field: "email", message: "Enter a valid email address." });
  }
  if (!password) {
    errors.push({ field: "password", message: "Enter your password." });
  }
  if (!password) {
    errors.push({ field: "password", message: "Enter your password." });
  } else if (state.isRegistering && password.length < 8) {
    errors.push({ field: "password", message: "Password must be at least 8 characters." });
  } else if (state.isRegistering && (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password))) {
    errors.push({ field: "password", message: "Include at least one letter and one number." });
  }
  if (errors.length) {
    showFieldErrors(elements.authForm, errors);
    return;
  }

  setAuthLoading(true);
  try {
    const path = state.isRegistering ? "/auth/register" : "/auth/login";
    const body = state.isRegistering
      ? { name, email, password }
      : { email, password };
    const response = await api(path, {
      method: "POST",
      body: JSON.stringify(body),
    });

    localStorage.setItem(TOKEN_KEY, response.token);
    state.user = response.user;
    await enterWorkspace();
    showToast(state.isRegistering ? "Your account is ready." : "Welcome back.");
  } catch (error) {
    if (error.errors?.length) {
      showFieldErrors(elements.authForm, error.errors);
    } else {
      elements.authFormError.textContent = error.message;
    }
  } finally {
    setAuthLoading(false);
  }
}

function buildTaskQuery() {
  const query = new URLSearchParams({
    page: String(state.page),
    limit: "10",
    sortBy: elements.sortFilter.value,
    order: state.order,
  });

  if (elements.statusFilter.value) {
    query.set("status", elements.statusFilter.value);
  }
  if (elements.priorityFilter.value) {
    query.set("priority", elements.priorityFilter.value);
  }
  if (elements.searchInput.value.trim()) {
    query.set("search", elements.searchInput.value.trim());
  }

  return query.toString();
}

function setListLoading(isLoading) {
  elements.taskList.setAttribute("aria-busy", String(isLoading));
  if (isLoading) {
    elements.taskList.replaceChildren();
    const loading = document.createElement("p");
    loading.className = "loading-state";
    loading.textContent = "Loading your tasks…";
    elements.taskList.append(loading);
  }
}

function formatDueDate(value) {
  if (!value) {
    return "";
  }
  return new Date(value).toISOString().slice(0, 10);
}

function isOverdue(task) {
  return task.status !== "completed" && task.dueDate && new Date(task.dueDate) < new Date();
}

function addBadge(container, label, className) {
  const badge = document.createElement("span");
  badge.className = `badge ${className}`;
  badge.textContent = label;
  container.append(badge);
}

function createTaskCard(task) {
  const article = document.createElement("article");
  article.className = "task-card";

  const main = document.createElement("div");
  main.className = "task-card-main";

  const titleRow = document.createElement("div");
  titleRow.className = "task-title-row";
  const title = document.createElement("h3");
  title.className = "task-title";
  title.textContent = task.title;
  titleRow.append(title);
  main.append(titleRow);

  if (task.description) {
    const description = document.createElement("p");
    description.className = "task-description";
    description.textContent = task.description;
    main.append(description);
  }

  const meta = document.createElement("div");
  meta.className = "task-meta";
  const statusLabels = {
    pending: "Pending",
    in_progress: "In progress",
    completed: "Completed",
  };
  addBadge(meta, statusLabels[task.status], `status-${task.status}`);
  addBadge(meta, `${task.priority[0].toUpperCase()}${task.priority.slice(1)} priority`, `priority-${task.priority}`);

  if (task.dueDate) {
    const due = document.createElement("span");
    due.className = `due-date${isOverdue(task) ? " overdue" : ""}`;
    due.textContent = `${isOverdue(task) ? "Overdue · " : "Due · "}${formatDueDate(task.dueDate)}`;
    meta.append(due);
  }
  main.append(meta);

  const actions = document.createElement("div");
  actions.className = "task-actions";
  const editButton = document.createElement("button");
  editButton.className = "button button-quiet";
  editButton.type = "button";
  editButton.textContent = "Edit";
  editButton.setAttribute("aria-label", `Edit ${task.title}`);
  editButton.addEventListener("click", () => openTaskDialog(task));

  const deleteButton = document.createElement("button");
  deleteButton.className = "button button-danger";
  deleteButton.type = "button";
  deleteButton.textContent = "Delete";
  deleteButton.setAttribute("aria-label", `Delete ${task.title}`);
  deleteButton.addEventListener("click", () => deleteTask(task));
  actions.append(editButton, deleteButton);

  article.append(main, actions);
  return article;
}

function renderTasks() {
  elements.taskList.replaceChildren();
  if (state.tasks.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    const hasFilters =
      elements.searchInput.value.trim() ||
      elements.statusFilter.value ||
      elements.priorityFilter.value;
    empty.textContent = hasFilters
      ? "No tasks match these filters."
      : "No tasks yet. Add one to get started.";
    elements.taskList.append(empty);
  } else {
    state.tasks.forEach((task) => {
      elements.taskList.append(createTaskCard(task));
    });
  }

  const showPagination = state.totalPages > 1;
  elements.pagination.hidden = !showPagination;
  elements.paginationInfo.textContent = `Page ${state.page} of ${state.totalPages} · ${state.total} tasks`;
  elements.previousPage.disabled = state.page <= 1;
  elements.nextPage.disabled = state.page >= state.totalPages;
}

async function loadTasks() {
  setListLoading(true);
  try {
    const response = await api(`/tasks?${buildTaskQuery()}`);
    state.tasks = response.data;
    state.total = response.pagination.total;
    state.totalPages = response.pagination.totalPages;
    renderTasks();
  } catch (error) {
    if (getToken()) {
      const message = document.createElement("p");
      message.className = "empty-state";
      message.textContent = error.message;
      elements.taskList.replaceChildren(message);
      showToast(error.message, true);
    }
  } finally {
    elements.taskList.setAttribute("aria-busy", "false");
  }
}

async function loadDashboard() {
  try {
    const summary = await api("/dashboard/summary");
    elements.summaryTotal.textContent = summary.total;
    elements.summaryPending.textContent = summary.pending;
    elements.summaryInProgress.textContent = summary.in_progress;
    elements.summaryCompleted.textContent = summary.completed;
    elements.summaryOverdue.textContent = summary.overdue;
    elements.summaryDueToday.textContent = summary.dueToday;
  } catch (error) {
    if (getToken()) {
      showToast(`Could not load dashboard: ${error.message}`, true);
    }
  }
}

async function enterWorkspace() {
  showApp();
  elements.userGreeting.textContent = `Hi, ${state.user.name}`;
  await Promise.all([loadDashboard(), loadTasks()]);
}

function refreshWorkspace() {
  return Promise.all([loadDashboard(), loadTasks()]);
}

function openTaskDialog(task = null) {
  state.editingTaskId = task?.id || null;
  elements.taskForm.reset();
  clearFieldErrors(elements.taskForm);
  elements.taskDialogTitle.textContent = task ? "Edit task" : "Add a task";
  elements.saveTaskButton.textContent = task ? "Save changes" : "Save task";

  if (task) {
    elements.taskTitle.value = task.title;
    elements.taskDescription.value = task.description || "";
    elements.taskStatus.value = task.status;
    elements.taskPriority.value = task.priority;
    elements.taskDueDate.value = formatDueDate(task.dueDate);
  }

  elements.taskDialog.showModal();
  elements.taskTitle.focus();
}

function closeTaskDialog() {
  elements.taskDialog.close();
}

function validateTaskForm() {
  const errors = [];
  const title = elements.taskTitle.value.trim();
  const description = elements.taskDescription.value;

  if (!title) {
    errors.push({ field: "title", message: "A task title is required." });
  } else if (title.length > 120) {
    errors.push({ field: "title", message: "Keep the title to 120 characters or fewer." });
  }
  if (description.length > 1000) {
    errors.push({ field: "description", message: "Keep the description to 1000 characters or fewer." });
  }

  return errors;
}

async function saveTask(event) {
  event.preventDefault();
  clearFieldErrors(elements.taskForm);
  const validationErrors = validateTaskForm();
  if (validationErrors.length) {
    showFieldErrors(elements.taskForm, validationErrors);
    return;
  }

  const dueDateValue = elements.taskDueDate.value;
  const body = {
    title: elements.taskTitle.value.trim(),
    description: elements.taskDescription.value.trim(),
    status: elements.taskStatus.value,
    priority: elements.taskPriority.value,
  };
  if (dueDateValue) {
    body.dueDate = dueDateValue;
  }

  elements.saveTaskButton.disabled = true;
  try {
    const editing = Boolean(state.editingTaskId);
    const path = editing ? `/tasks/${state.editingTaskId}` : "/tasks";
    await api(path, {
      method: editing ? "PATCH" : "POST",
      body: JSON.stringify(body),
    });
    closeTaskDialog();
    showToast(editing ? "Task updated." : "Task created.");
    await refreshWorkspace();
  } catch (error) {
    if (error.errors?.length) {
      showFieldErrors(elements.taskForm, error.errors);
    } else {
      elements.taskFormError.textContent = error.message;
    }
  } finally {
    elements.saveTaskButton.disabled = false;
  }
}

async function deleteTask(task) {
  if (!window.confirm(`Delete "${task.title}"? This cannot be undone.`)) {
    return;
  }

  try {
    await api(`/tasks/${task.id}`, { method: "DELETE" });
    showToast("Task deleted.");
    if (state.tasks.length === 1 && state.page > 1) {
      state.page -= 1;
    }
    await refreshWorkspace();
  } catch (error) {
    showToast(error.message, true);
  }
}

function updateOrderButton() {
  const isDescending = state.order === "desc";
  elements.orderLabel.textContent = isDescending ? "Newest" : "Oldest";
  elements.orderIcon.textContent = isDescending ? "↓" : "↑";
  elements.orderButton.setAttribute(
    "aria-label",
    `Sort ${isDescending ? "ascending" : "descending"}`
  );
}

function handleFilterChange() {
  state.page = 1;
  loadTasks();
}

function logout(showMessage = true) {
  invalidateSession();
  state.tasks = [];
  elements.userGreeting.textContent = "";
  if (showMessage) {
    showToast("You have been logged out.");
  }
}

function bindEvents() {
  elements.authForm.addEventListener("submit", handleAuthSubmit);
  elements.authModeToggle.addEventListener("click", () => {
    setAuthMode(!state.isRegistering);
  });
  elements.logoutButton.addEventListener("click", () => logout());
  elements.addTaskButton.addEventListener("click", () => openTaskDialog());
  elements.filtersForm.addEventListener("submit", (event) => event.preventDefault());
  elements.searchInput.addEventListener("input", () => {
    window.clearTimeout(state.searchTimer);
    state.searchTimer = window.setTimeout(handleFilterChange, 300);
  });
  elements.statusFilter.addEventListener("change", handleFilterChange);
  elements.priorityFilter.addEventListener("change", handleFilterChange);
  elements.sortFilter.addEventListener("change", handleFilterChange);
  elements.orderButton.addEventListener("click", () => {
    state.order = state.order === "desc" ? "asc" : "desc";
    updateOrderButton();
    handleFilterChange();
  });
  elements.previousPage.addEventListener("click", () => {
    if (state.page > 1) {
      state.page -= 1;
      loadTasks();
    }
  });
  elements.nextPage.addEventListener("click", () => {
    if (state.page < state.totalPages) {
      state.page += 1;
      loadTasks();
    }
  });
  elements.taskForm.addEventListener("submit", saveTask);
  elements.closeDialogButton.addEventListener("click", closeTaskDialog);
  elements.cancelDialogButton.addEventListener("click", closeTaskDialog);
  elements.taskDialog.addEventListener("click", (event) => {
    if (event.target === elements.taskDialog) {
      closeTaskDialog();
    }
  });
}

async function initialize() {
  bindEvents();
  setAuthMode(false);
  updateOrderButton();

  if (!getToken()) {
    showAuth();
    return;
  }

  try {
    const response = await api("/auth/me");
    state.user = response.user;
    await enterWorkspace();
  } catch (error) {
    if (getToken()) {
      showAuth();
      showToast(error.message, true);
    }
  }
}

initialize();

const BASE = `${(import.meta.env.VITE_API_URL || "").replace(/\/$/, "")}/api`;

async function req(method, path, body) {
  const opts = {
    method,
    headers: body instanceof FormData ? {} : { "Content-Type": "application/json" },
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
  };
  const res = await fetch(`${BASE}${path}`, opts);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || "Request failed");
  }
  return res.json();
}

export const api = {
  // Tasks
  getTasks: (params = {}) => req("GET", `/tasks?${new URLSearchParams(params)}`),
  createTask: (data) => req("POST", "/tasks", data),
  getTask: (id) => req("GET", `/tasks/${id}`),
  updateTask: (id, data) => req("PATCH", `/tasks/${id}`, data),
  deleteTask: (id) => req("DELETE", `/tasks/${id}`),
  archiveTask: (id) => req("PATCH", `/tasks/${id}/archive`),
  reorderTasks: (items) => req("PATCH", "/tasks/reorder", items),

  // Subtasks
  getSubtasks: (id) => req("GET", `/tasks/${id}/subtasks`),
  createSubtask: (parentId, data) => req("POST", `/tasks/${parentId}/subtasks`, data),

  // Settings
  getSettings: () => req("GET", "/settings"),
  updateSettings: (data) => req("PATCH", "/settings", data),

  // Attachments
  uploadAttachment: (taskId, file) => {
    const form = new FormData();
    form.append("file", file);
    return req("POST", `/tasks/${taskId}/attachments`, form);
  },
  deleteAttachment: (taskId, filename) =>
    req("DELETE", `/tasks/${taskId}/attachments/${filename}`),

  // AI
  getToday: () => req("POST", "/ai/today"),
};

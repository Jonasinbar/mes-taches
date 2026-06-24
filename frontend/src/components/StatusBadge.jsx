const CLASS_MAP = {
  "TODO": "status-todo",
  "TODO TODAY": "status-todo-today",
  "IN PROGRESS": "status-in-progress",
  "DONE": "status-done",
  "RECURRENT": "status-recurrent",
};

export default function StatusBadge({ status }) {
  const cls = CLASS_MAP[status] || "status-todo";
  return <span className={`status-badge ${cls}`}>{status}</span>;
}

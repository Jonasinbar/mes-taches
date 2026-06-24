import { useState } from "react";
import styles from "./TaskTable.module.css";

export default function NewTaskRow({ settings, onAdd, onCancel }) {
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState(settings.statuses[0] || "TODO");
  const [category, setCategory] = useState("");

  const submit = (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAdd({ title: title.trim(), status, category });
  };

  return (
    <tr className={styles.newTaskRow}>
      <td></td>
      <td>
        <form onSubmit={submit} className={styles.newTaskForm}>
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Task title…"
            className={styles.newTaskInput}
          />
        </form>
      </td>
      <td>
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          {settings.statuses.map((s) => <option key={s}>{s}</option>)}
        </select>
      </td>
      <td>
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">—</option>
          {settings.categories.map((c) => <option key={c}>{c}</option>)}
        </select>
      </td>
      <td colSpan={99}>
        <div className={styles.newTaskActions}>
          <button className="btn-primary" onClick={submit}>Add</button>
          <button className="btn-ghost" onClick={onCancel}>Cancel</button>
        </div>
      </td>
    </tr>
  );
}

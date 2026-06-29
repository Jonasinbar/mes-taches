import { useState, useContext } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import StatusBadge from "../StatusBadge";
import CustomCell from "./CustomCell";
import styles from "./TaskTable.module.css";
import { createContext } from "react";

export const StatusesCtx = createContext([]);

function notePreview(md) {
  if (!md?.trim()) return null;
  const stripped = md
    .replace(/!\[.*?\]\(.*?\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/#{1,6}\s+/g, "")
    .replace(/[*_]{1,2}([^*_\n]+)[*_]{1,2}/g, "$1")
    .replace(/`{1,3}[^`]*`{1,3}/g, "")
    .replace(/^>\s/gm, "")
    .replace(/^[-*+]\s/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (!stripped) return null;
  return stripped.length > 220 ? stripped.slice(0, 220) + "…" : stripped;
}

function InlineStatus({ task, onUpdate }) {
  const statuses = useContext(StatusesCtx);
  const [editing, setEditing] = useState(false);

  if (!editing) {
    return (
      <span
        className={styles.inlineStatusBadge}
        onClick={(e) => { e.stopPropagation(); setEditing(true); }}
        title="Click to change status"
      >
        <StatusBadge status={task.status} />
      </span>
    );
  }
  return (
    <select
      autoFocus
      value={task.status}
      onChange={(e) => { onUpdate(task.id, { status: e.target.value }); setEditing(false); }}
      onBlur={() => setEditing(false)}
      onClick={(e) => e.stopPropagation()}
    >
      {statuses.map((s) => <option key={s}>{s}</option>)}
    </select>
  );
}

function staticCell(t, colId) {
  switch (colId) {
    case "category": return t.category || <span className={styles.empty}>—</span>;
    case "tags":
      return t.tags?.length
        ? t.tags.map((tag) => <span key={tag} className="tag">{tag}</span>)
        : <span className={styles.empty}>—</span>;
    case "project_link":
      return t.project_link
        ? <a href={t.project_link} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>↗ link</a>
        : <span className={styles.empty}>—</span>;
    case "created_at":
      return t.created_at ? new Date(t.created_at).toLocaleDateString() : "—";
    default:
      return t[colId] ?? <span className={styles.empty}>—</span>;
  }
}

function TaskRowInner({ task, visibleCols, onOpen, onArchive, onDelete, onUpdate, isSubtask }) {
  const preview = notePreview(task.notes_md);
  return (
    <>
      {visibleCols.map((col) => (
        <td key={col.id} onClick={() => onOpen(task)} style={{ cursor: "pointer" }}>
          {col.id === "title" ? (
            <span className={styles.titleCell}>
              {isSubtask && <span className={styles.subtaskIndent}>└</span>}
              <span className={`${styles.titleText} ${isSubtask ? styles.subtaskTitleText : ""}`}>
                {task.title}
              </span>
              {task.archived && <span className={styles.archivedBadge}>archived</span>}
              {preview && <div className={styles.noteTooltip}>{preview}</div>}
            </span>
          ) : col.id === "status" ? (
            // stopPropagation is inside InlineStatus
            <span onClick={(e) => e.stopPropagation()}>
              <InlineStatus task={task} onUpdate={onUpdate} />
            </span>
          ) : col.isCustom ? (
            <span onClick={(e) => e.stopPropagation()}>
              <CustomCell
                fieldDef={col.fieldDef}
                value={task.custom?.[col.id]}
                onSave={(val) => onUpdate(task.id, { [`custom.${col.id}`]: val })}
              />
            </span>
          ) : staticCell(task, col.id)}
        </td>
      ))}
      <td className={styles.actions} onClick={(e) => e.stopPropagation()}>
        <button className={styles.actionBtn} title="Archive" onClick={() => onArchive(task.id)}>
          {task.archived ? "↩" : "📦"}
        </button>
        <button className={`${styles.actionBtn} ${styles.deleteBtn}`} title="Delete" onClick={() => onDelete(task.id)}>
          ✕
        </button>
      </td>
    </>
  );
}

export default function TaskRow({
  task, visibleCols, onOpen, onArchive, onDelete, onUpdate,
  subtasks, showSubtasks,
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: task.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  return (
    <>
      <tr
        ref={setNodeRef}
        style={style}
        className={`${styles.taskRow} ${task.archived ? styles.archived : ""}`}
      >
        {/* Drag handle — stopPropagation so it doesn't open task */}
        <td
          className={styles.dragHandle}
          onClick={(e) => e.stopPropagation()}
        >
          <span
            className={styles.dragGrip}
            {...attributes}
            {...listeners}
            title="Drag to reorder"
          >
            ⠿
          </span>
        </td>
        <TaskRowInner
          task={task}
          visibleCols={visibleCols}
          onOpen={onOpen}
          onArchive={onArchive}
          onDelete={onDelete}
          onUpdate={onUpdate}
          isSubtask={false}
        />
      </tr>

      {showSubtasks && task.has_subtasks && (subtasks || []).map((sub) => (
        <tr
          key={sub.id}
          className={`${styles.taskRow} ${styles.subtaskRow} ${sub.archived ? styles.archived : ""}`}
        >
          <td></td>
          <TaskRowInner
            task={sub}
            visibleCols={visibleCols}
            onOpen={onOpen}
            onArchive={onArchive}
            onDelete={onDelete}
            onUpdate={onUpdate}
            isSubtask={true}
          />
        </tr>
      ))}
    </>
  );
}

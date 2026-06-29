import { useState, useEffect } from "react";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import FilterBar from "./FilterBar";
import ColumnToggle from "./ColumnToggle";
import NewTaskRow from "./NewTaskRow";
import TaskRow, { StatusesCtx } from "./TaskRow";
import StatusBadge from "../StatusBadge";
import styles from "./TaskTable.module.css";
import { useUrlState } from "../../hooks/useUrlState";
import { api } from "../../api/client";

const STATIC_COLUMNS = [
  { id: "title", header: "Title" },
  { id: "status", header: "Status" },
  { id: "category", header: "Category" },
  { id: "tags", header: "Tags" },
  { id: "project_link", header: "Link" },
  { id: "created_at", header: "Created" },
];

function buildColumns(customFields = []) {
  return [
    ...STATIC_COLUMNS,
    ...customFields.map((f) => ({ id: f.id, header: f.name, isCustom: true, fieldDef: f })),
  ];
}

export default function TaskTable({ tasks, loading, settings, onFetch, onCreate, onUpdate, onDelete, onArchive, onReorder, onOpen }) {
  const [urlState, setUrlState] = useUrlState();
  const [, forceRender] = useState(0);
  const [showNewRow, setShowNewRow] = useState(false);
  // Cache of subtasks by parent id, loaded lazily
  const [subtasksCache, setSubtasksCache] = useState({});

  useEffect(() => {
    const handler = () => forceRender((n) => n + 1);
    window.addEventListener("urlchange", handler);
    return () => window.removeEventListener("urlchange", handler);
  }, []);

  useEffect(() => {
    const params = {};
    if (urlState.statuses?.length) params.status = urlState.statuses.join(",");
    if (urlState.categories?.length) params.category = urlState.categories.join(",");
    if (urlState.tags) params.tags = urlState.tags;
    if (urlState.search) params.search = urlState.search;
    if (urlState.sort_by) params.sort_by = urlState.sort_by;
    if (urlState.sort_dir) params.sort_dir = urlState.sort_dir;
    params.archived = urlState.archived;
    if (urlState.customFilters) {
      Object.entries(urlState.customFilters).forEach(([k, v]) => { if (v) params[k] = v; });
    }
    onFetch(params);
    // Invalidate subtask cache when filters change (tasks list may have changed)
    setSubtasksCache({});
  }, [
    JSON.stringify(urlState.statuses), JSON.stringify(urlState.categories), urlState.tags,
    urlState.search, urlState.sort_by, urlState.sort_dir,
    urlState.archived,
    JSON.stringify(urlState.customFilters),
  ]);

  const showSubtasks = urlState.showSubtasks !== false;

  // Lazy-load subtasks for a parent
  const loadSubtasks = async (parentId) => {
    if (subtasksCache[parentId] !== undefined) return;
    // Optimistic placeholder to prevent duplicate fetches
    setSubtasksCache((prev) => ({ ...prev, [parentId]: [] }));
    const subs = await api.getSubtasks(parentId);
    setSubtasksCache((prev) => ({ ...prev, [parentId]: subs }));
  };

  // When the global toggle is on, eagerly load subtasks for every parent that has them
  useEffect(() => {
    if (!showSubtasks) return;
    tasks.filter((t) => t.has_subtasks).forEach((t) => loadSubtasks(t.id));
  }, [tasks, showSubtasks]);

  // Wrap onUpdate to also keep subtask cache in sync
  const handleUpdate = async (id, data) => {
    const updated = await onUpdate(id, data);
    setSubtasksCache((prev) => {
      let changed = false;
      const next = {};
      for (const [pid, subs] of Object.entries(prev)) {
        const idx = subs.findIndex((s) => s.id === id);
        if (idx !== -1) {
          next[pid] = [...subs.slice(0, idx), updated, ...subs.slice(idx + 1)];
          changed = true;
        } else {
          next[pid] = subs;
        }
      }
      return changed ? next : prev;
    });
    return updated;
  };

  const allColumns = buildColumns(settings.custom_fields);
  const hiddenCols = urlState.hiddenCols || [];
  const visibleCols = allColumns.filter((c) => !hiddenCols.includes(c.id));

  const handleSort = (colId) => {
    const sortKey = allColumns.find((c) => c.id === colId)?.isCustom ? `custom.${colId}` : colId;
    if (urlState.sort_by === sortKey) {
      setUrlState({ sort_dir: urlState.sort_dir === "asc" ? "desc" : "asc" });
    } else {
      setUrlState({ sort_by: sortKey, sort_dir: "asc" });
    }
  };

  const isSorted = (colId) => {
    const key = allColumns.find((c) => c.id === colId)?.isCustom ? `custom.${colId}` : colId;
    return urlState.sort_by === key;
  };

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const handleDragEnd = ({ active, over }) => {
    if (!over || active.id === over.id) return;
    const oldIndex = tasks.findIndex((t) => t.id === active.id);
    const newIndex = tasks.findIndex((t) => t.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;
    onReorder(arrayMove(tasks, oldIndex, newIndex));
  };

  return (
    <div className={styles.wrapper}>
      <div className={styles.toolbar}>
        <FilterBar state={urlState} setState={setUrlState} settings={settings} />
        <label className={styles.subtaskToggle}>
          <input
            type="checkbox"
            checked={showSubtasks}
            onChange={(e) => setUrlState({ showSubtasks: e.target.checked })}
          />
          Subtasks
        </label>
        <ColumnToggle columns={allColumns} hiddenCols={hiddenCols} setHiddenCols={(cols) => setUrlState({ hiddenCols: cols })} />
        <button className="btn-primary" onClick={() => setShowNewRow(true)}>+ New task</button>
      </div>

      {/* Mobile card list — hidden on desktop */}
      <div className={styles.mobileCards}>
        {loading ? (
          <div className={styles.emptyState}>Loading…</div>
        ) : tasks.length === 0 ? (
          <div className={styles.emptyState}>No tasks yet. Click "+ New task" to get started.</div>
        ) : (
          tasks.map((task) => (
            <div
              key={task.id}
              className={`${styles.mobileCard} ${task.archived ? styles.archived : ""}`}
              onClick={() => onOpen(task)}
            >
              <div className={styles.mobileCardTitle}>{task.title}</div>
              <div className={styles.mobileCardMeta}>
                <StatusBadge status={task.status} />
                {task.category && <span className={styles.mobileCardCategory}>{task.category}</span>}
                {task.tags?.map((t) => <span key={t} className="tag">{t}</span>)}
              </div>
              <div className={styles.mobileCardActions} onClick={(e) => e.stopPropagation()}>
                <button className={styles.actionBtn} onClick={() => onArchive(task.id)}>
                  {task.archived ? "↩" : "📦"}
                </button>
                <button className={`${styles.actionBtn} ${styles.deleteBtn}`} onClick={() => onDelete(task.id)}>✕</button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Desktop table — hidden on mobile */}
      <div className={styles.tableWrapper}>
        <table>
          <thead>
            <tr>
              <th style={{ width: 32 }}></th>
              {visibleCols.map((col) => (
                <th
                  key={col.id}
                  className={`${styles.sortable} ${isSorted(col.id) ? styles.sorted : ""}`}
                  onClick={() => handleSort(col.id)}
                >
                  {col.header}
                  <span className={styles.sortIcon}>
                    {isSorted(col.id) ? (urlState.sort_dir === "asc" ? "↑" : "↓") : "↕"}
                  </span>
                </th>
              ))}
              <th></th>
            </tr>
          </thead>
          <tbody>
            {showNewRow && (
              <NewTaskRow
                settings={settings}
                onAdd={async (data) => { await onCreate(data); setShowNewRow(false); }}
                onCancel={() => setShowNewRow(false)}
              />
            )}
            {loading ? (
              <tr><td colSpan={visibleCols.length + 2} className={styles.emptyState}>Loading…</td></tr>
            ) : tasks.length === 0 && !showNewRow ? (
              <tr><td colSpan={visibleCols.length + 2} className={styles.emptyState}>No tasks yet. Click "+ New task" to get started.</td></tr>
            ) : (
              <StatusesCtx.Provider value={settings.statuses || []}>
                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                  <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
                    {tasks.map((task) => (
                      <TaskRow
                        key={task.id}
                        task={task}
                        visibleCols={visibleCols}
                        subtasks={subtasksCache[task.id]}
                        showSubtasks={showSubtasks}
                        onOpen={onOpen}
                        onArchive={onArchive}
                        onDelete={onDelete}
                        onUpdate={handleUpdate}
                      />
                    ))}
                  </SortableContext>
                </DndContext>
              </StatusesCtx.Provider>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

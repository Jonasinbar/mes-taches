import { useState, useEffect, useRef } from "react";
import MDEditor from "@uiw/react-md-editor";
import { api } from "../../api/client";
import StatusBadge from "../StatusBadge";
import styles from "./TaskPage.module.css";

function CustomFieldWidget({ fieldDef, value, onChange }) {
  if (fieldDef.type === "boolean") {
    return (
      <label className={styles.boolField}>
        <input type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} />
        {value ? "Yes" : "No"}
      </label>
    );
  }
  if (fieldDef.type === "select") {
    return (
      <select value={value || ""} onChange={(e) => onChange(e.target.value)} style={{ width: "100%" }}>
        <option value="">—</option>
        {fieldDef.options.map((o) => <option key={o}>{o}</option>)}
      </select>
    );
  }
  if (fieldDef.type === "multiselect") {
    const selected = Array.isArray(value) ? value : [];
    const toggle = (opt) =>
      onChange(selected.includes(opt) ? selected.filter((v) => v !== opt) : [...selected, opt]);
    return (
      <div className={styles.multiselectGroup}>
        {fieldDef.options.map((opt) => (
          <label key={opt} className={styles.multiselectOption}>
            <input type="checkbox" checked={selected.includes(opt)} onChange={() => toggle(opt)} />
            {opt}
          </label>
        ))}
      </div>
    );
  }
  if (fieldDef.type === "longtext") {
    return <textarea value={value || ""} onChange={(e) => onChange(e.target.value)} rows={3} style={{ width: "100%", resize: "vertical" }} />;
  }
  const inputType = { date: "date", number: "number", url: "url" }[fieldDef.type] || "text";
  return (
    <input
      type={inputType}
      value={value || ""}
      onChange={(e) => onChange(e.target.value)}
      style={{ width: "100%" }}
      placeholder={fieldDef.type === "url" ? "https://…" : ""}
    />
  );
}

export default function TaskPage({ task: initialTask, settings, onUpdate, onDelete, onArchive, onBack, onOpenTask }) {
  const [form, setForm] = useState(initialTask);
  const [subtasks, setSubtasks] = useState([]);
  const [newSubtask, setNewSubtask] = useState("");
  const [tagInput, setTagInput] = useState("");
  const [editingMd, setEditingMd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [expandedSections, setExpandedSections] = useState({ attachments: false, custom: false });
  const fileRef = useRef();

  const isSubtask = !!initialTask.parent_id;
  const customFields = settings.custom_fields || [];
  const colorMode = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";

  useEffect(() => {
    setForm(initialTask);
    setDirty(false);
    if (!initialTask.parent_id) {
      api.getSubtasks(initialTask.id).then(setSubtasks).catch(console.error);
    }
  }, [initialTask.id]);

  const set = (key, value) => { setForm((f) => ({ ...f, [key]: value })); setDirty(true); };
  const setCustom = (fieldId, value) => {
    setForm((f) => ({ ...f, custom: { ...(f.custom || {}), [fieldId]: value } }));
    setDirty(true);
  };

  const save = async () => {
    if (!dirty) return;
    setSaving(true);
    try {
      await onUpdate(form.id, {
        title: form.title,
        status: form.status,
        category: form.category,
        tags: form.tags,
        project_link: form.project_link,
        notes_md: form.notes_md,
        custom: form.custom || {},
      });
      setDirty(false);
    } finally {
      setSaving(false);
    }
  };

  const handleBack = async () => { await save(); onBack(); };

  const addTag = () => {
    const t = tagInput.trim();
    if (t && !(form.tags || []).includes(t)) set("tags", [...(form.tags || []), t]);
    setTagInput("");
  };
  const removeTag = (tag) => set("tags", (form.tags || []).filter((t) => t !== tag));

  const addSubtask = async () => {
    if (!newSubtask.trim()) return;
    const sub = await api.createSubtask(form.id, { title: newSubtask.trim() });
    setSubtasks((prev) => [...prev, sub]);
    setNewSubtask("");
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const att = await api.uploadAttachment(form.id, file);
    set("attachments", [...(form.attachments || []), att]);
  };
  const deleteAttachment = async (filename) => {
    await api.deleteAttachment(form.id, filename);
    set("attachments", (form.attachments || []).filter((a) => a.filename !== filename));
  };

  const toggleSection = (key) =>
    setExpandedSections((s) => ({ ...s, [key]: !s[key] }));

  const attachmentCount = (form.attachments || []).length;
  const hasCustom = customFields.length > 0;
  const hasSubtasksData = subtasks.length > 0 || !isSubtask;

  return (
    <div className={styles.page}>
      {/* Top bar */}
      <div className={styles.topBar}>
        <button className={styles.backBtn} onClick={handleBack}>← Back</button>
        <div className={styles.topActions}>
          {dirty && (
            <button className="btn-primary" onClick={save} disabled={saving}>
              {saving ? "Saving…" : "Save"}
            </button>
          )}
          <button className="btn-ghost" onClick={() => { onArchive(form.id); onBack(); }}>
            {form.archived ? "Unarchive" : "Archive"}
          </button>
          <button className="btn-danger" onClick={() => { onDelete(form.id); onBack(); }}>Delete</button>
        </div>
      </div>

      {/* Centered content */}
      <div className={styles.scrollArea}>
        <div className={styles.container}>

          {/* Title */}
          <input
            className={styles.titleInput}
            value={form.title}
            onChange={(e) => set("title", e.target.value)}
            onBlur={save}
          />

          {/* Inline meta strip */}
          <div className={styles.metaStrip}>
            <select
              value={form.status}
              onChange={(e) => { set("status", e.target.value); }}
              onBlur={save}
              className={styles.metaSelect}
            >
              {settings.statuses.map((s) => <option key={s}>{s}</option>)}
            </select>

            <select
              value={form.category || ""}
              onChange={(e) => { set("category", e.target.value); }}
              onBlur={save}
              className={styles.metaSelect}
            >
              <option value="">No category</option>
              {settings.categories.map((c) => <option key={c}>{c}</option>)}
            </select>

            <div className={styles.tagsInline}>
              {(form.tags || []).map((tag) => (
                <span key={tag} className={styles.tagChip}>
                  {tag}
                  <button onClick={() => removeTag(tag)}>×</button>
                </span>
              ))}
              <input
                className={styles.tagInputInline}
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addTag(); } }}
                placeholder="+ tag"
              />
            </div>

            {form.project_link && (
              <a href={form.project_link} target="_blank" rel="noopener noreferrer" className={styles.projectLink}>
                ↗ Link
              </a>
            )}
          </div>

          {/* Markdown — hero area */}
          <div className={styles.notesArea}>
            <div className={styles.notesHeader}>
              <span className={styles.notesLabel}>Notes</span>
              <button
                className={`btn-ghost ${styles.editToggle}`}
                onClick={() => { setEditingMd((v) => !v); }}
              >
                {editingMd ? "Preview" : "Edit"}
              </button>
            </div>

            {editingMd ? (
              <div data-color-mode={colorMode} className={styles.editorWrapper}>
                <MDEditor
                  value={form.notes_md || ""}
                  onChange={(val) => set("notes_md", val || "")}
                  height="100%"
                  preview="edit"
                />
              </div>
            ) : (
              <div
                className={styles.renderedMd}
                data-color-mode={colorMode}
                onClick={() => setEditingMd(true)}
                title="Click to edit"
              >
                {form.notes_md ? (
                  <MDEditor.Markdown source={form.notes_md} style={{ background: "transparent", color: "inherit" }} />
                ) : (
                  <p className={styles.emptyNotes}>Click to add notes…</p>
                )}
              </div>
            )}
          </div>

          {/* Secondary sections — collapsible */}
          <div className={styles.secondarySections}>

            {/* Attachments */}
            <div className={styles.section}>
              <button className={styles.sectionToggle} onClick={() => toggleSection("attachments")}>
                <span>Attachments {attachmentCount > 0 && <span className={styles.badge}>{attachmentCount}</span>}</span>
                <span>{expandedSections.attachments ? "▴" : "▾"}</span>
              </button>
              {expandedSections.attachments && (
                <div className={styles.sectionBody}>
                  {(form.attachments || []).map((att) => (
                    <div key={att.filename} className={styles.attachmentItem}>
                      <a href={att.url} target="_blank" rel="noopener noreferrer">📎 {att.original_name}</a>
                      <button className={styles.deleteBtn} onClick={() => deleteAttachment(att.filename)}>✕</button>
                    </div>
                  ))}
                  <input ref={fileRef} type="file" style={{ display: "none" }} onChange={handleFileUpload} />
                  <button className={styles.uploadBtn} onClick={() => fileRef.current.click()}>+ Attach file</button>
                </div>
              )}
            </div>

            {/* Custom fields */}
            {hasCustom && (
              <div className={styles.section}>
                <button className={styles.sectionToggle} onClick={() => toggleSection("custom")}>
                  <span>Custom fields</span>
                  <span>{expandedSections.custom ? "▴" : "▾"}</span>
                </button>
                {expandedSections.custom && (
                  <div className={styles.sectionBody}>
                    <div className={styles.fieldGrid}>
                      {customFields.map((f) => (
                        <div key={f.id} className={`${styles.field} ${["longtext", "multiselect"].includes(f.type) ? styles.fullWidth : ""}`}>
                          <label>{f.name}</label>
                          <CustomFieldWidget
                            fieldDef={f}
                            value={(form.custom || {})[f.id]}
                            onChange={(val) => setCustom(f.id, val)}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Project link (if not shown in meta strip because it's set) */}
            {!form.project_link && (
              <div className={styles.section}>
                <button className={styles.sectionToggle} onClick={() => toggleSection("link")}>
                  <span>Project link</span>
                  <span>{expandedSections.link ? "▴" : "▾"}</span>
                </button>
                {expandedSections.link && (
                  <div className={styles.sectionBody}>
                    <input
                      type="url"
                      value={form.project_link || ""}
                      onChange={(e) => set("project_link", e.target.value)}
                      onBlur={save}
                      placeholder="https://…"
                      style={{ width: "100%" }}
                    />
                  </div>
                )}
              </div>
            )}

            {/* Subtasks — always visible, no toggle */}
            {!isSubtask && (
              <div className={styles.section}>
                <div className={styles.sectionHeader}>
                  <span>Subtasks {subtasks.length > 0 && <span className={styles.badge}>{subtasks.length}</span>}</span>
                </div>
                <div className={styles.sectionBody}>
                  {subtasks.map((sub) => (
                    <div
                      key={sub.id}
                      className={`${styles.subtaskItem} ${onOpenTask ? styles.subtaskItemClickable : ""}`}
                      onClick={onOpenTask ? () => onOpenTask(sub) : undefined}
                    >
                      <StatusBadge status={sub.status} />
                      <span>{sub.title}</span>
                    </div>
                  ))}
                  <div className={styles.addSubtaskForm}>
                    <input
                      value={newSubtask}
                      onChange={(e) => setNewSubtask(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && addSubtask()}
                      placeholder="Add a subtask…"
                      style={{ flex: 1 }}
                    />
                    <button className="btn-ghost" onClick={addSubtask}>Add</button>
                  </div>
                </div>
              </div>
            )}

          </div>

          <div className={styles.meta}>
            Created: {form.created_at ? new Date(form.created_at).toLocaleString() : "—"}
          </div>

        </div>
      </div>
    </div>
  );
}

import { useState, useEffect, useRef } from "react";
import MDEditor from "@uiw/react-md-editor";
import { api } from "../../api/client";
import StatusBadge from "../StatusBadge";
import { CustomDisplay } from "../TaskTable/CustomCell";
import styles from "./TaskDetail.module.css";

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
      <select value={value || ""} onChange={(e) => onChange(e.target.value)}>
        <option value="">—</option>
        {fieldDef.options.map((o) => <option key={o}>{o}</option>)}
      </select>
    );
  }
  if (fieldDef.type === "multiselect") {
    const selected = Array.isArray(value) ? value : [];
    const toggle = (opt) => {
      onChange(selected.includes(opt) ? selected.filter((v) => v !== opt) : [...selected, opt]);
    };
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
    return (
      <textarea
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        rows={3}
        style={{ width: "100%", resize: "vertical" }}
      />
    );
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

export default function TaskDetail({ task, settings, onClose, onUpdate, onDelete, onArchive }) {
  const [form, setForm] = useState(task);
  const [subtasks, setSubtasks] = useState([]);
  const [newSubtask, setNewSubtask] = useState("");
  const [tagInput, setTagInput] = useState("");
  const [saving, setSaving] = useState(false);
  const fileRef = useRef();

  const isSubtask = !!task.parent_id;
  const customFields = settings.custom_fields || [];

  useEffect(() => {
    setForm(task);
    if (!isSubtask) {
      api.getSubtasks(task.id).then(setSubtasks).catch(console.error);
    }
  }, [task.id]);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const setCustom = (fieldId, value) =>
    setForm((f) => ({ ...f, custom: { ...(f.custom || {}), [fieldId]: value } }));

  const save = async () => {
    setSaving(true);
    try {
      const updated = await onUpdate(form.id, {
        title: form.title,
        status: form.status,
        category: form.category,
        tags: form.tags,
        project_link: form.project_link,
        notes_md: form.notes_md,
        custom: form.custom || {},
      });
      setSaving(false);
      return updated;
    } catch (e) {
      setSaving(false);
      throw e;
    }
  };

  const handleClose = async () => { await save(); onClose(); };

  const addTag = () => {
    const t = tagInput.trim();
    if (t && !form.tags.includes(t)) set("tags", [...form.tags, t]);
    setTagInput("");
  };
  const removeTag = (tag) => set("tags", form.tags.filter((t) => t !== tag));

  const addSubtask = async () => {
    if (!newSubtask.trim()) return;
    const sub = await api.createSubtask(task.id, { title: newSubtask.trim() });
    setSubtasks((prev) => [...prev, sub]);
    setNewSubtask("");
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const att = await api.uploadAttachment(task.id, file);
    set("attachments", [...(form.attachments || []), att]);
  };

  const deleteAttachment = async (filename) => {
    await api.deleteAttachment(task.id, filename);
    set("attachments", form.attachments.filter((a) => a.filename !== filename));
  };

  return (
    <div className={styles.overlay} onClick={(e) => e.target === e.currentTarget && handleClose()}>
      <div className={styles.panel}>
        <div className={styles.header}>
          <input className={styles.titleInput} value={form.title} onChange={(e) => set("title", e.target.value)} />
          <button className={styles.closeBtn} onClick={handleClose}>✕</button>
        </div>

        <div className={styles.body}>
          <div className={styles.fieldGrid}>
            <div className={styles.field}>
              <label>Status</label>
              <select value={form.status} onChange={(e) => set("status", e.target.value)}>
                {settings.statuses.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div className={styles.field}>
              <label>Category</label>
              <select value={form.category || ""} onChange={(e) => set("category", e.target.value)}>
                <option value="">—</option>
                {settings.categories.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div className={`${styles.field} ${styles.fullWidth}`}>
              <label>Project link</label>
              <input type="url" value={form.project_link || ""} onChange={(e) => set("project_link", e.target.value)} placeholder="https://…" />
            </div>
            <div className={`${styles.field} ${styles.fullWidth}`}>
              <label>Tags</label>
              <div className={styles.tagsInput}>
                {(form.tags || []).map((tag) => (
                  <span key={tag} className={styles.tagChip}>
                    {tag}<button onClick={() => removeTag(tag)}>×</button>
                  </span>
                ))}
                <input
                  className={styles.tagInput}
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addTag(); } }}
                  placeholder="Add tag…"
                />
              </div>
            </div>
          </div>

          {/* Custom fields */}
          {customFields.length > 0 && (
            <div className={styles.section}>
              <h3>Custom fields</h3>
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

          {/* Notes */}
          <div className={styles.section}>
            <h3>Notes</h3>
            <div data-color-mode={document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light"}>
              <MDEditor value={form.notes_md || ""} onChange={(val) => set("notes_md", val || "")} height={240} preview="live" />
            </div>
          </div>

          {/* Attachments */}
          <div className={styles.section}>
            <h3>Attachments</h3>
            <div className={styles.attachmentList}>
              {(form.attachments || []).map((att) => (
                <div key={att.filename} className={styles.attachmentItem}>
                  <a href={att.url} target="_blank" rel="noopener noreferrer" title={att.original_name}>📎 {att.original_name}</a>
                  <button className={styles.deleteBtn} onClick={() => deleteAttachment(att.filename)}>✕</button>
                </div>
              ))}
            </div>
            <input ref={fileRef} type="file" style={{ display: "none" }} onChange={handleFileUpload} />
            <button className={styles.uploadBtn} onClick={() => fileRef.current.click()}>+ Attach file</button>
          </div>

          {/* Subtasks */}
          {!isSubtask && (
            <div className={styles.section}>
              <h3>Subtasks</h3>
              <div className={styles.subtaskList}>
                {subtasks.map((sub) => (
                  <div key={sub.id} className={styles.subtaskItem}>
                    <StatusBadge status={sub.status} />
                    <span>{sub.title}</span>
                  </div>
                ))}
              </div>
              <div className={styles.addSubtaskForm}>
                <input
                  value={newSubtask}
                  onChange={(e) => setNewSubtask(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && addSubtask()}
                  placeholder="Add a subtask…"
                />
                <button className="btn-ghost" onClick={addSubtask}>Add</button>
              </div>
            </div>
          )}
        </div>

        <div className={styles.footer}>
          <button className="btn-ghost" onClick={() => onArchive(task.id)}>{task.archived ? "Unarchive" : "Archive"}</button>
          <button className="btn-danger" onClick={() => { onDelete(task.id); onClose(); }}>Delete</button>
          <button className="btn-primary" onClick={handleClose} disabled={saving}>{saving ? "Saving…" : "Save & close"}</button>
        </div>
      </div>
    </div>
  );
}

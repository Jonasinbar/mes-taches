import { useState } from "react";
import styles from "./Settings.module.css";

const FIELD_TYPES = [
  { value: "text", label: "Text" },
  { value: "longtext", label: "Long text" },
  { value: "select", label: "Select" },
  { value: "multiselect", label: "Multi-select" },
  { value: "date", label: "Date" },
  { value: "boolean", label: "Boolean" },
  { value: "number", label: "Number" },
  { value: "url", label: "URL" },
];

function genId() {
  return "cf_" + Math.random().toString(36).slice(2, 10);
}

function ListEditor({ label, items, onChange }) {
  const [input, setInput] = useState("");
  const add = () => {
    const v = input.trim();
    if (v && !items.includes(v)) { onChange([...items, v]); setInput(""); }
  };
  const remove = (item) => onChange(items.filter((i) => i !== item));
  const rename = (oldVal, newVal) => {
    if (!newVal.trim()) return;
    onChange(items.map((i) => (i === oldVal ? newVal.trim() : i)));
  };
  return (
    <div className={styles.listEditor}>
      <h3>{label}</h3>
      <ul className={styles.itemList}>
        {items.map((item) => (
          <li key={item} className={styles.item}>
            <input defaultValue={item} onBlur={(e) => rename(item, e.target.value)} className={styles.renameInput} />
            <button className={styles.removeBtn} onClick={() => remove(item)}>✕</button>
          </li>
        ))}
      </ul>
      <div className={styles.addRow}>
        <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder={`New ${label.toLowerCase()}…`} />
        <button className="btn-primary" onClick={add}>Add</button>
      </div>
    </div>
  );
}

function OptionsEditor({ options, onChange }) {
  const [input, setInput] = useState("");
  const add = () => {
    const v = input.trim();
    if (v && !options.includes(v)) { onChange([...options, v]); setInput(""); }
  };
  const remove = (opt) => onChange(options.filter((o) => o !== opt));
  return (
    <div className={styles.optionsEditor}>
      <div className={styles.optionsList}>
        {options.map((opt) => (
          <span key={opt} className={styles.optionChip}>
            {opt}
            <button onClick={() => remove(opt)}>×</button>
          </span>
        ))}
      </div>
      <div className={styles.addRow}>
        <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="Add option…" style={{ flex: 1 }} />
        <button className="btn-ghost" onClick={add} style={{ padding: "5px 10px" }}>Add</button>
      </div>
    </div>
  );
}

function CustomColumnEditor({ fields, onChange }) {
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState("text");
  const [newOptions, setNewOptions] = useState([]);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const addField = () => {
    const name = newName.trim();
    if (!name) return;
    const field = { id: genId(), name, type: newType, options: newOptions, order: fields.length };
    onChange([...fields, field]);
    setNewName(""); setNewType("text"); setNewOptions([]);
  };

  const updateField = (id, patch) => onChange(fields.map((f) => f.id === id ? { ...f, ...patch } : f));

  const deleteField = (id) => {
    onChange(fields.filter((f) => f.id !== id));
    setConfirmDelete(null);
  };

  const needsOptions = ["select", "multiselect"].includes(newType);

  return (
    <div className={styles.listEditor}>
      <h3>Custom columns</h3>

      {fields.length === 0 && (
        <p className={styles.emptyHint}>No custom columns yet. Create one below.</p>
      )}

      <div className={styles.customFieldList}>
        {fields.map((f) => (
          <div key={f.id} className={styles.customFieldItem}>
            <div className={styles.customFieldHeader}>
              <input
                className={styles.renameInput}
                defaultValue={f.name}
                onBlur={(e) => updateField(f.id, { name: e.target.value.trim() || f.name })}
              />
              <span className={styles.typeBadge}>{FIELD_TYPES.find((t) => t.value === f.type)?.label || f.type}</span>
              {confirmDelete === f.id ? (
                <span className={styles.confirmRow}>
                  Delete? Orphaned values stay in DB but are ignored.{" "}
                  <button className={styles.removeBtn} onClick={() => deleteField(f.id)}>Yes</button>
                  <button className="btn-ghost" style={{ padding: "2px 8px", fontSize: 12 }} onClick={() => setConfirmDelete(null)}>No</button>
                </span>
              ) : (
                <button className={styles.removeBtn} onClick={() => setConfirmDelete(f.id)}>✕</button>
              )}
            </div>
            {["select", "multiselect"].includes(f.type) && (
              <OptionsEditor options={f.options} onChange={(opts) => updateField(f.id, { options: opts })} />
            )}
          </div>
        ))}
      </div>

      <div className={styles.newFieldForm}>
        <input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && addField()}
          placeholder="Column name…"
          className={styles.newFieldName}
        />
        <select value={newType} onChange={(e) => { setNewType(e.target.value); setNewOptions([]); }}>
          {FIELD_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
        <button className="btn-primary" onClick={addField} disabled={!newName.trim()}>Add column</button>
      </div>

      {needsOptions && (
        <div className={styles.newFieldOptions}>
          <label style={{ fontSize: 11, color: "var(--text-secondary)" }}>Options for new column:</label>
          <OptionsEditor options={newOptions} onChange={setNewOptions} />
        </div>
      )}
    </div>
  );
}

export default function Settings({ settings, onUpdate, onClose }) {
  const [statuses, setStatuses] = useState(settings.statuses);
  const [categories, setCategories] = useState(settings.categories);
  const [customFields, setCustomFields] = useState(settings.custom_fields || []);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    await onUpdate({ statuses, categories, custom_fields: customFields });
    setSaving(false);
    onClose();
  };

  return (
    <div className={styles.overlay} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={styles.modal}>
        <div className={styles.header}>
          <h2>Settings</h2>
          <button className={styles.closeBtn} onClick={onClose}>✕</button>
        </div>
        <div className={styles.body}>
          <ListEditor label="Statuses" items={statuses} onChange={setStatuses} />
          <ListEditor label="Categories" items={categories} onChange={setCategories} />
          <CustomColumnEditor fields={customFields} onChange={setCustomFields} />
        </div>
        <div className={styles.footer}>
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={save} disabled={saving}>{saving ? "Saving…" : "Save"}</button>
        </div>
      </div>
    </div>
  );
}

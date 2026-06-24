import { useState, useRef, useEffect } from "react";
import styles from "./CustomCell.module.css";

// Read-only display of a custom field value
export function CustomDisplay({ fieldDef, value }) {
  if (value === null || value === undefined || value === "") {
    return <span className={styles.empty}>—</span>;
  }
  switch (fieldDef.type) {
    case "boolean":
      return <span className={value ? styles.boolTrue : styles.boolFalse}>{value ? "✓" : "✗"}</span>;
    case "date":
      return <span>{new Date(value + "T00:00:00").toLocaleDateString()}</span>;
    case "multiselect":
      if (!Array.isArray(value) || value.length === 0) return <span className={styles.empty}>—</span>;
      return <>{value.map((v) => <span key={v} className="tag">{v}</span>)}</>;
    case "url":
      return <a href={value} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>↗ link</a>;
    case "longtext":
      return <span className={styles.longtext} title={value}>{value}</span>;
    default:
      return <span>{String(value)}</span>;
  }
}

// Inline cell: click-to-edit
export default function CustomCell({ fieldDef, value, onSave }) {
  const [editing, setEditing] = useState(false);
  const [local, setLocal] = useState(value);
  const inputRef = useRef();

  useEffect(() => { setLocal(value); }, [value]);
  useEffect(() => {
    if (editing && inputRef.current) inputRef.current.focus();
  }, [editing]);

  const commit = (val) => {
    setEditing(false);
    if (val !== value) onSave(val);
  };

  const cancel = () => { setLocal(value); setEditing(false); };

  // Boolean: toggle directly, no editing state
  if (fieldDef.type === "boolean") {
    return (
      <span
        className={`${styles.boolCell} ${value ? styles.boolTrue : styles.boolFalse}`}
        onClick={(e) => { e.stopPropagation(); onSave(!value); }}
        title="Click to toggle"
      >
        {value ? "✓" : "✗"}
      </span>
    );
  }

  if (!editing) {
    return (
      <span className={styles.readCell} onClick={(e) => { e.stopPropagation(); setEditing(true); setLocal(value); }}>
        <CustomDisplay fieldDef={fieldDef} value={value} />
        <span className={styles.editHint}>✎</span>
      </span>
    );
  }

  // Select
  if (fieldDef.type === "select") {
    return (
      <select
        ref={inputRef}
        value={local || ""}
        onChange={(e) => commit(e.target.value)}
        onBlur={() => commit(local)}
        onKeyDown={(e) => { if (e.key === "Escape") cancel(); }}
        onClick={(e) => e.stopPropagation()}
        autoFocus
      >
        <option value="">—</option>
        {fieldDef.options.map((o) => <option key={o}>{o}</option>)}
      </select>
    );
  }

  // Multiselect: popover with checkboxes
  if (fieldDef.type === "multiselect") {
    const selected = Array.isArray(local) ? local : [];
    const toggle = (opt) => {
      const next = selected.includes(opt) ? selected.filter((v) => v !== opt) : [...selected, opt];
      setLocal(next);
    };
    return (
      <div className={styles.multiWrapper} onClick={(e) => e.stopPropagation()}>
        <div className={styles.multiPopover}>
          {fieldDef.options.map((opt) => (
            <label key={opt} className={styles.multiOption}>
              <input type="checkbox" checked={selected.includes(opt)} onChange={() => toggle(opt)} />
              {opt}
            </label>
          ))}
          <div className={styles.multiActions}>
            <button className="btn-primary" style={{ fontSize: 11, padding: "3px 8px" }} onClick={() => commit(local)}>OK</button>
            <button className="btn-ghost" style={{ fontSize: 11, padding: "3px 8px" }} onClick={cancel}>✕</button>
          </div>
        </div>
      </div>
    );
  }

  // Text-like inputs
  const inputType = {
    date: "date",
    number: "number",
    url: "url",
    text: "text",
    longtext: "text",
  }[fieldDef.type] || "text";

  const El = fieldDef.type === "longtext" ? "textarea" : "input";

  return (
    <El
      ref={inputRef}
      type={inputType}
      value={local || ""}
      onChange={(e) => setLocal(e.target.value)}
      onBlur={() => commit(local)}
      onKeyDown={(e) => {
        if (e.key === "Enter" && fieldDef.type !== "longtext") commit(local);
        if (e.key === "Escape") cancel();
      }}
      onClick={(e) => e.stopPropagation()}
      className={styles.inlineInput}
      rows={fieldDef.type === "longtext" ? 2 : undefined}
      autoFocus
    />
  );
}

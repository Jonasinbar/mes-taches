import { useState, useRef, useEffect } from "react";
import styles from "./TaskTable.module.css";

function MultiSelectDropdown({ placeholder, options, selected, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef();

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const toggle = (val) =>
    onChange(selected.includes(val) ? selected.filter((v) => v !== val) : [...selected, val]);

  const label =
    selected.length === 0 ? placeholder :
    selected.length === 1 ? selected[0] :
    `${selected.length} selected`;

  return (
    <div className={styles.multiSelectWrapper} ref={ref}>
      <button
        className={`${styles.multiSelectBtn} ${selected.length ? styles.multiSelectActive : ""}`}
        onClick={() => setOpen((v) => !v)}
        type="button"
      >
        {label} <span className={styles.multiSelectCaret}>▾</span>
      </button>
      {open && (
        <div className={styles.multiSelectDropdown}>
          {options.map((opt) => (
            <label key={opt} className={styles.multiSelectOption}>
              <input
                type="checkbox"
                checked={selected.includes(opt)}
                onChange={() => toggle(opt)}
              />
              {opt}
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

export default function FilterBar({ state, setState, settings }) {
  const customFields = settings.custom_fields || [];
  const filterableCustom = customFields.filter((f) =>
    ["select", "multiselect", "boolean"].includes(f.type)
  );

  const hasActiveFilter =
    state.statuses?.length || state.categories?.length ||
    state.search || state.tags ||
    Object.values(state.customFilters || {}).some(Boolean);

  const setCustomFilter = (id, val) => setState({ customFilters: { [id]: val } });

  return (
    <div className={styles.filterBar}>
      <input
        className={styles.searchInput}
        placeholder="Search tasks…"
        value={state.search}
        onChange={(e) => setState({ search: e.target.value })}
      />

      <MultiSelectDropdown
        placeholder="All statuses"
        options={settings.statuses}
        selected={state.statuses || []}
        onChange={(vals) => setState({ statuses: vals })}
      />

      <MultiSelectDropdown
        placeholder="All categories"
        options={settings.categories}
        selected={state.categories || []}
        onChange={(vals) => setState({ categories: vals })}
      />

      {filterableCustom.map((f) => {
        const currentVal = (state.customFilters || {})[f.id] || "";
        if (f.type === "boolean") {
          return (
            <select key={f.id} value={currentVal} onChange={(e) => setCustomFilter(f.id, e.target.value)}>
              <option value="">All ({f.name})</option>
              <option value="true">✓ {f.name}</option>
              <option value="false">✗ {f.name}</option>
            </select>
          );
        }
        return (
          <select key={f.id} value={currentVal} onChange={(e) => setCustomFilter(f.id, e.target.value)}>
            <option value="">All ({f.name})</option>
            {f.options.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
        );
      })}

      <label className={styles.archiveToggle}>
        <input
          type="checkbox"
          checked={state.archived}
          onChange={(e) => setState({ archived: e.target.checked })}
        />
        Show archived
      </label>

      {hasActiveFilter && (
        <button
          className="btn-ghost"
          onClick={() => setState({ statuses: [], categories: [], search: "", tags: "", customFilters: {} })}
        >
          Clear filters
        </button>
      )}
    </div>
  );
}

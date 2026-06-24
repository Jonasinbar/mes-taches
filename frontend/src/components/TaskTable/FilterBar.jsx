import styles from "./TaskTable.module.css";

export default function FilterBar({ state, setState, settings }) {
  const customFields = settings.custom_fields || [];
  const filterableCustom = customFields.filter((f) =>
    ["select", "multiselect", "boolean"].includes(f.type)
  );

  const hasActiveFilter = state.status || state.category || state.search || state.tags ||
    Object.values(state.customFilters || {}).some(Boolean);

  const setCustomFilter = (id, val) => {
    setState({ customFilters: { [id]: val } });
  };

  return (
    <div className={styles.filterBar}>
      <input
        className={styles.searchInput}
        placeholder="Search tasks…"
        value={state.search}
        onChange={(e) => setState({ search: e.target.value })}
      />

      <select value={state.status} onChange={(e) => setState({ status: e.target.value })}>
        <option value="">All statuses</option>
        {settings.statuses.map((s) => <option key={s} value={s}>{s}</option>)}
      </select>

      <select value={state.category} onChange={(e) => setState({ category: e.target.value })}>
        <option value="">All categories</option>
        {settings.categories.map((c) => <option key={c} value={c}>{c}</option>)}
      </select>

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
          onClick={() => setState({ status: "", category: "", search: "", tags: "", customFilters: {} })}
        >
          Clear filters
        </button>
      )}
    </div>
  );
}

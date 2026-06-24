import { useCallback } from "react";

function parse(search) {
  const p = new URLSearchParams(search);
  const customFilters = {};
  for (const [key, val] of p.entries()) {
    if (key.startsWith("cf_")) customFilters[key] = val;
  }
  return {
    status: p.get("status") || "",
    category: p.get("category") || "",
    tags: p.get("tags") || "",
    search: p.get("search") || "",
    sort_by: p.get("sort_by") || "priority_order",
    sort_dir: p.get("sort_dir") || "asc",
    archived: p.get("archived") === "true",
    hiddenCols: p.get("hiddenCols") ? p.get("hiddenCols").split(",") : [],
    showSubtasks: p.get("showSubtasks") !== "false", // default true
    customFilters,
  };
}

function serialize(state) {
  const p = new URLSearchParams();
  if (state.status) p.set("status", state.status);
  if (state.category) p.set("category", state.category);
  if (state.tags) p.set("tags", state.tags);
  if (state.search) p.set("search", state.search);
  if (state.sort_by && state.sort_by !== "priority_order") p.set("sort_by", state.sort_by);
  if (state.sort_dir && state.sort_dir !== "asc") p.set("sort_dir", state.sort_dir);
  if (state.archived) p.set("archived", "true");
  if (state.hiddenCols && state.hiddenCols.length) p.set("hiddenCols", state.hiddenCols.join(","));
  if (state.showSubtasks === false) p.set("showSubtasks", "false");
  if (state.customFilters) {
    for (const [key, val] of Object.entries(state.customFilters)) {
      if (val) p.set(key, val);
    }
  }
  return p.toString();
}

export function useUrlState() {
  const state = parse(window.location.search);

  const setState = useCallback((updates) => {
    const current = parse(window.location.search);
    const next = { ...current, ...updates };
    if (updates.customFilters) {
      next.customFilters = { ...current.customFilters, ...updates.customFilters };
    }
    const qs = serialize(next);
    const url = qs ? `?${qs}` : window.location.pathname;
    window.history.replaceState(null, "", url);
    window.dispatchEvent(new Event("urlchange"));
  }, []);

  return [state, setState];
}

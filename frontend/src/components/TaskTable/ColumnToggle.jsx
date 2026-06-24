import { useState } from "react";
import styles from "./TaskTable.module.css";

export default function ColumnToggle({ columns, hiddenCols, setHiddenCols }) {
  const [open, setOpen] = useState(false);

  const toggle = (id) => {
    setHiddenCols(
      hiddenCols.includes(id)
        ? hiddenCols.filter((c) => c !== id)
        : [...hiddenCols, id]
    );
  };

  return (
    <div className={styles.columnToggleWrapper}>
      <button className="btn-ghost" onClick={() => setOpen((o) => !o)}>
        Columns ▾
      </button>
      {open && (
        <div className={styles.columnDropdown}>
          {columns.map((col) => (
            <label key={col.id} className={styles.columnOption}>
              <input
                type="checkbox"
                checked={!hiddenCols.includes(col.id)}
                onChange={() => toggle(col.id)}
              />
              {col.header}
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

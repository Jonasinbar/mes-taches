import { useState, useEffect } from "react";
import { api } from "../../api/client";
import styles from "./TodayModal.module.css";

export default function TodayModal({ onClose }) {
  const [loading, setLoading] = useState(false);
  const [schedule, setSchedule] = useState(null);
  const [error, setError] = useState(null);

  const generate = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getToday();
      setSchedule(res.schedule);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  // Auto-generate on open
  useEffect(() => { generate(); }, []);

  return (
    <div className={styles.overlay} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={styles.modal}>
        <div className={styles.header}>
          <h2>What to do today?</h2>
          <button className={styles.closeBtn} onClick={onClose}>✕</button>
        </div>
        <div className={styles.body}>
          {loading && <div className={styles.loading}><span className={styles.spinner} /> Generating your schedule…</div>}
          {error && (
            <div className={styles.error}>
              {error}
              {error.includes("not configured") && (
                <p className={styles.hint}>Add your <code>ANTHROPIC_API_KEY</code> to <code>backend/.env</code> and restart the server.</p>
              )}
            </div>
          )}
          {schedule && !loading && (
            <pre className={styles.schedule}>{schedule}</pre>
          )}
        </div>
        <div className={styles.footer}>
          <button className="btn-ghost" onClick={generate} disabled={loading}>
            {loading ? "Generating…" : "Regenerate"}
          </button>
          <button className="btn-primary" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

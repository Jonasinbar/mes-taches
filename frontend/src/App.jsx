import { useState, useEffect } from "react";
import TaskTable from "./components/TaskTable/TaskTable";
import TaskPage from "./components/TaskDetail/TaskPage";
import Settings from "./components/Settings/Settings";
import TodayModal from "./components/TodayModal/TodayModal";
import { useTasks } from "./hooks/useTasks";
import { useSettings } from "./hooks/useSettings";
import { api } from "./api/client";
import styles from "./App.module.css";

function useRoute() {
  const [path, setPath] = useState(window.location.pathname);
  useEffect(() => {
    const handler = () => setPath(window.location.pathname);
    window.addEventListener("popstate", handler);
    return () => window.removeEventListener("popstate", handler);
  }, []);
  return path;
}

function navigate(to) {
  window.history.pushState(null, "", to);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

export default function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem("theme") || "light");
  const [showSettings, setShowSettings] = useState(false);
  const [showToday, setShowToday] = useState(false);
  const [openTask, setOpenTask] = useState(null);
  const [taskLoading, setTaskLoading] = useState(false);

  const route = useRoute();
  const taskIdFromUrl = route.startsWith("/task/") ? route.slice(6) : null;

  const { tasks, loading, fetchTasks, createTask, updateTask, deleteTask, archiveTask, reorderTasks } = useTasks();
  const { settings, updateSettings } = useSettings();

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("theme", theme);
  }, [theme]);

  // Load task when navigating directly to /task/:id
  useEffect(() => {
    if (taskIdFromUrl) {
      setTaskLoading(true);
      api.getTask(taskIdFromUrl)
        .then((t) => { setOpenTask(t); setTaskLoading(false); })
        .catch(() => { navigate("/"); setTaskLoading(false); });
    } else {
      setOpenTask(null);
    }
  }, [taskIdFromUrl]);

  const handleOpen = (task) => {
    setOpenTask(task);
    navigate(`/task/${task.id}`);
  };

  const handleBack = () => {
    setOpenTask(null);
    navigate("/");
  };

  const handleUpdate = async (id, data) => {
    const updated = await updateTask(id, data);
    if (openTask?.id === id) setOpenTask(updated);
    return updated;
  };

  const handleDelete = async (id) => {
    await deleteTask(id);
    if (openTask?.id === id) handleBack();
  };

  const handleArchive = async (id) => {
    await archiveTask(id);
    if (openTask?.id === id) handleBack();
  };

  // Task detail page
  if (taskIdFromUrl) {
    if (taskLoading || !openTask) {
      return (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh", color: "var(--text-secondary)" }}>
          Loading…
        </div>
      );
    }
    return (
      <TaskPage
        task={openTask}
        settings={settings}
        onUpdate={handleUpdate}
        onDelete={handleDelete}
        onArchive={handleArchive}
        onBack={handleBack}
        onOpenTask={handleOpen}
      />
    );
  }

  // Main table view
  return (
    <div className={styles.app}>
      <header className={styles.header}>
        <h1 className={styles.logo}>My Tasks</h1>
        <div className={styles.headerActions}>
          <button className={styles.todayBtn} onClick={() => setShowToday(true)}>
            ✨ What to do today?
          </button>
          <button className="btn-ghost" onClick={() => setShowSettings(true)} title="Settings">
            ⚙ Settings
          </button>
          <button
            className={styles.themeBtn}
            onClick={() => setTheme((t) => t === "light" ? "dark" : "light")}
            title="Toggle theme"
          >
            {theme === "light" ? "🌙" : "☀️"}
          </button>
        </div>
      </header>

      <main className={styles.main}>
        <TaskTable
          tasks={tasks}
          loading={loading}
          settings={settings}
          onFetch={fetchTasks}
          onCreate={createTask}
          onUpdate={handleUpdate}
          onDelete={handleDelete}
          onArchive={handleArchive}
          onReorder={reorderTasks}
          onOpen={handleOpen}
        />
      </main>

      {showSettings && (
        <Settings
          settings={settings}
          onUpdate={updateSettings}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showToday && <TodayModal onClose={() => setShowToday(false)} />}
    </div>
  );
}

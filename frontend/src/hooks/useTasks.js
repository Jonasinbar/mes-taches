import { useState, useCallback } from "react";
import { api } from "../api/client";

export function useTasks() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchTasks = useCallback(async (params = {}) => {
    setLoading(true);
    try {
      const data = await api.getTasks(params);
      setTasks(data);
    } finally {
      setLoading(false);
    }
  }, []);

  const createTask = async (data) => {
    const task = await api.createTask(data);
    setTasks((prev) => [...prev, task]);
    return task;
  };

  const updateTask = async (id, data) => {
    const updated = await api.updateTask(id, data);
    setTasks((prev) => prev.map((t) => (t.id === id ? updated : t)));
    return updated;
  };

  const deleteTask = async (id) => {
    await api.deleteTask(id);
    setTasks((prev) => prev.filter((t) => t.id !== id && t.parent_id !== id));
  };

  const archiveTask = async (id) => {
    const updated = await api.archiveTask(id);
    // Remove from current view (archived tasks are hidden by default)
    setTasks((prev) => prev.filter((t) => t.id !== id && t.parent_id !== id));
    return updated;
  };

  const reorderTasks = async (newOrder) => {
    setTasks(newOrder);
    const items = newOrder.map((t, i) => ({ id: t.id, priority_order: (i + 1) * 1000 }));
    await api.reorderTasks(items);
  };

  return { tasks, loading, fetchTasks, createTask, updateTask, deleteTask, archiveTask, reorderTasks, setTasks };
}

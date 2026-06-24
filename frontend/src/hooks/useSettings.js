import { useState, useEffect } from "react";
import { api } from "../api/client";

export function useSettings() {
  const [settings, setSettings] = useState({ statuses: [], categories: [] });

  useEffect(() => {
    api.getSettings().then(setSettings).catch(console.error);
  }, []);

  const updateSettings = async (data) => {
    const updated = await api.updateSettings(data);
    setSettings(updated);
    return updated;
  };

  return { settings, updateSettings, setSettings };
}

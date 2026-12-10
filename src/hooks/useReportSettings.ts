
import { useState, useEffect, useCallback, useRef } from "react";
import { ReportSetting, fetchSettings } from "@/services/reportSettingsService";
import { useAuth } from "@/components/auth/AuthContext";

export const useReportSettings = (connectionStatus: "checking" | "connected" | "disconnected") => {
  const { user } = useAuth();
  const userId = user?.id;
  const requestVersion = useRef(0);
  const [settings, setSettings] = useState<ReportSetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSettings = useCallback(async () => {
    const version = ++requestVersion.current;
    setSettings([]);
    if (connectionStatus !== "connected" || !userId) {
      setLoading(false);
      return;
    }
    
    try {
      setLoading(true);
      setError(null);
      const data = await fetchSettings();
      if (version !== requestVersion.current) return;
      setSettings(data);
    } catch (err) {
      if (version !== requestVersion.current) return;
      setError(err instanceof Error ? err.message : "An error occurred while fetching settings");
      console.error("Error fetching settings:", err);
    } finally {
      if (version === requestVersion.current) setLoading(false);
    }
  }, [connectionStatus, userId]);

  // Load settings on initial render and when connection status changes
  useEffect(() => {
    loadSettings();
    return () => { requestVersion.current += 1; };
  }, [loadSettings]);

  return { 
    settings, 
    loading, 
    error, 
    setSettings, 
    reloadSettings: loadSettings 
  };
};

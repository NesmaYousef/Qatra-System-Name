import { useEffect, useRef } from "react";
import { updateDriverGps } from "@workspace/api-client-react";
import { enqueue } from "@/lib/offline-queue";

const GPS_INTERVAL_MS = 10_000;
const LAST_POS_KEY = "driver_last_gps";

export function useGpsStreaming(taskId: string | null, active: boolean) {
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!active || !taskId) {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    async function broadcastPosition() {
      if (!navigator.geolocation) return;
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const payload = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
            taskId,
            recordedAt: new Date().toISOString(),
          };
          localStorage.setItem(LAST_POS_KEY, JSON.stringify(payload));
          if (navigator.onLine) {
            try {
              await updateDriverGps(payload as Parameters<typeof updateDriverGps>[0]);
            } catch {
              await enqueue("gps", payload as Record<string, unknown>);
            }
          } else {
            await enqueue("gps", payload as Record<string, unknown>);
          }
        },
        () => {},
        { enableHighAccuracy: true, timeout: 8_000 },
      );
    }

    broadcastPosition();
    intervalRef.current = setInterval(broadcastPosition, GPS_INTERVAL_MS);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [taskId, active]);
}

export function getLastKnownPosition() {
  try {
    const raw = localStorage.getItem(LAST_POS_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

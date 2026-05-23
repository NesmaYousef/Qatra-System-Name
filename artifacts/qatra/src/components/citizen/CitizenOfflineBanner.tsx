import { WifiOff, Wifi, RefreshCw } from "lucide-react";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { useEffect, useRef, useState } from "react";
import { dequeueAll, removeOp } from "@/lib/offline-queue";
import { sendWaterNeedSignal } from "@workspace/api-client-react";

export function CitizenOfflineBanner() {
  const isOnline = useOnlineStatus();
  const wasOffline = useRef(false);
  const [syncing, setSyncing] = useState(false);
  const [syncedCount, setSyncedCount] = useState(0);
  const [showSynced, setShowSynced] = useState(false);

  useEffect(() => {
    if (isOnline && wasOffline.current) {
      replayQueue();
    }
    wasOffline.current = !isOnline;
  }, [isOnline]);

  async function replayQueue() {
    const ops = await dequeueAll();
    const signals = ops.filter(op => op.type === "signal");
    if (signals.length === 0) return;

    setSyncing(true);
    let count = 0;
    for (const op of signals) {
      try {
        await sendWaterNeedSignal();
        await removeOp(op.id);
        count++;
      } catch {
        // leave in queue for next reconnect
      }
    }
    setSyncing(false);
    if (count > 0) {
      setSyncedCount(count);
      setShowSynced(true);
      setTimeout(() => setShowSynced(false), 4000);
    }
  }

  if (isOnline && !showSynced) return null;

  if (!isOnline) {
    return (
      <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 flex items-center gap-2 text-amber-800 text-sm" data-testid="citizen-offline-banner">
        <WifiOff className="h-4 w-4 shrink-0" />
        <span>You're offline — zone data shown is cached. Water need signals will sync when reconnected.</span>
      </div>
    );
  }

  if (showSynced) {
    return (
      <div className="bg-green-50 border-b border-green-200 px-4 py-2 flex items-center gap-2 text-green-800 text-sm" data-testid="citizen-synced-banner">
        {syncing ? <RefreshCw className="h-4 w-4 shrink-0 animate-spin" /> : <Wifi className="h-4 w-4 shrink-0" />}
        <span>{syncing ? "Syncing queued signals…" : `Back online — ${syncedCount} signal${syncedCount !== 1 ? "s" : ""} synced.`}</span>
      </div>
    );
  }

  return null;
}

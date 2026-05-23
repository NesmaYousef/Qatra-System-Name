import { WifiOff, Wifi } from "lucide-react";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { useEffect, useRef, useState } from "react";
import { dequeueAll, removeOp } from "@/lib/offline-queue";
import { updateDriverGps, submitDeliveryProof } from "@workspace/api-client-react";
import type { GpsPosition, ProofInput } from "@workspace/api-client-react";

export function OfflineBanner() {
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
    setSyncing(true);
    const ops = await dequeueAll();
    let count = 0;
    for (const op of ops) {
      try {
        if (op.type === "gps") {
          await updateDriverGps(op.payload as unknown as GpsPosition);
          await removeOp(op.id);
          count++;
        } else if (op.type === "proof") {
          const { taskId, ...rest } = op.payload as unknown as { taskId: string } & ProofInput;
          await submitDeliveryProof(taskId, rest);
          await removeOp(op.id);
          count++;
        }
      } catch {
        break;
      }
    }
    setSyncing(false);
    if (count > 0) {
      setSyncedCount(count);
      setShowSynced(true);
      setTimeout(() => setShowSynced(false), 4000);
    }
  }

  if (isOnline && !syncing && !showSynced) return null;

  if (!isOnline) {
    return (
      <div className="bg-amber-500 text-white text-sm py-2 px-4 flex items-center gap-2 justify-center" data-testid="offline-banner">
        <WifiOff className="h-4 w-4 shrink-0" />
        <span>You're offline — task list and route are cached. Changes will sync when you reconnect.</span>
      </div>
    );
  }

  if (syncing) {
    return (
      <div className="bg-blue-500 text-white text-sm py-2 px-4 flex items-center gap-2 justify-center">
        <Wifi className="h-4 w-4 shrink-0 animate-pulse" />
        <span>Back online — syncing queued actions…</span>
      </div>
    );
  }

  if (showSynced) {
    return (
      <div className="bg-green-600 text-white text-sm py-2 px-4 flex items-center gap-2 justify-center">
        <Wifi className="h-4 w-4 shrink-0" />
        <span>{syncedCount} action{syncedCount !== 1 ? "s" : ""} synced successfully.</span>
      </div>
    );
  }

  return null;
}

import {
  useGetMyCitizenZone,
  getGetMyCitizenZoneQueryKey,
  useSendWaterNeedSignal,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Shell } from "@/components/layout/Shell";
import { Droplets, Clock, AlertTriangle, ShieldCheck, Calendar, CheckCircle2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { enqueue } from "@/lib/offline-queue";

export default function CitizenDashboard() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const isOnline = useOnlineStatus();
  const [isSignaling, setIsSignaling] = useState(false);
  const [lastSignalScore, setLastSignalScore] = useState<number | null>(null);
  const [signalQueued, setSignalQueued] = useState(false);

  const { data: zone, isLoading } = useGetMyCitizenZone({
    query: { queryKey: getGetMyCitizenZoneQueryKey() },
  });
  const signalMutation = useSendWaterNeedSignal();

  const handleSignal = async () => {
    if (!zone?.zoneId) return;
    setIsSignaling(true);
    setSignalQueued(false);

    if (!isOnline) {
      await enqueue("signal", { zoneId: zone.zoneId });
      setSignalQueued(true);
      setIsSignaling(false);
      toast({
        title: "Signal Queued",
        description: "You're offline — your water need signal will be sent when you reconnect.",
      });
      return;
    }

    try {
      const result = await signalMutation.mutateAsync();
      setLastSignalScore(result.updatedPriorityScore);
      toast({
        title: "Signal Sent",
        description: `Your water need has been registered. Zone priority updated to ${result.updatedPriorityScore.toFixed(0)}.`,
      });
      queryClient.invalidateQueries({ queryKey: getGetMyCitizenZoneQueryKey() });
    } catch {
      toast({ title: "Error", description: "Failed to send signal.", variant: "destructive" });
    } finally {
      setIsSignaling(false);
    }
  };

  const priorityScore = lastSignalScore ?? zone?.priorityScore ?? 0;
  const urgencyColor =
    priorityScore >= 70
      ? "text-red-600"
      : priorityScore >= 40
      ? "text-amber-600"
      : "text-green-600";
  const urgencyLabel =
    priorityScore >= 70 ? "Critical" : priorityScore >= 40 ? "Moderate" : "Low";

  return (
    <Shell role="citizen">
      <div className="space-y-6">
        <h1 className="text-3xl font-bold tracking-tight">Citizen Portal</h1>

        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-64" />
            <Skeleton className="h-32" />
          </div>
        ) : zone ? (
          <div className="grid gap-6">
            <Card className="border-t-4 border-t-primary">
              <CardHeader>
                <CardTitle className="text-2xl">{zone.zoneName}</CardTitle>
                <CardDescription>Your assigned neighborhood zone</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-4 bg-muted/50 rounded-lg flex flex-col gap-1">
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" /> Zone Urgency
                    </span>
                    <span className={`text-2xl font-bold ${urgencyColor}`}>
                      {priorityScore.toFixed(0)}
                    </span>
                    <span className={`text-xs font-medium ${urgencyColor}`}>{urgencyLabel}</span>
                  </div>

                  <div className="p-4 bg-muted/50 rounded-lg flex flex-col gap-1">
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> Last Delivery
                    </span>
                    <span className="font-medium text-sm">
                      {zone.lastDeliveryAt
                        ? new Date(zone.lastDeliveryAt).toLocaleDateString()
                        : "Unknown"}
                    </span>
                  </div>

                  <div className="p-4 bg-muted/50 rounded-lg flex flex-col gap-1">
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" /> Next Scheduled
                    </span>
                    <span className="font-medium text-sm">
                      {zone.nextScheduledAt
                        ? new Date(zone.nextScheduledAt).toLocaleDateString()
                        : "Not scheduled"}
                    </span>
                  </div>

                  <div className="p-4 bg-muted/50 rounded-lg flex flex-col gap-1">
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <Droplets className="w-3.5 h-3.5" /> Zone Signals
                    </span>
                    <span className="text-2xl font-bold text-primary">{zone.signalCount}</span>
                    <span className="text-xs text-muted-foreground">this period</span>
                  </div>
                </div>

                <div className="bg-primary/5 border border-primary/20 p-6 rounded-lg text-center space-y-4">
                  <div className="mx-auto w-16 h-16 bg-primary/20 rounded-full flex items-center justify-center">
                    <Droplets className="h-8 w-8 text-primary" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold">Need Water?</h3>
                    <p className="text-sm text-muted-foreground mt-1">
                      Tap below to signal your household's need. This increases your zone's priority
                      score so NGOs dispatch deliveries sooner.
                    </p>
                  </div>

                  {signalQueued && (
                    <div className="flex items-center justify-center gap-2 text-amber-700 bg-amber-50 border border-amber-200 rounded-md p-2 text-sm">
                      <Clock className="h-4 w-4 shrink-0" />
                      Signal queued — will send when you reconnect.
                    </div>
                  )}

                  {lastSignalScore !== null && !signalQueued && (
                    <div className="flex items-center justify-center gap-2 text-green-700 bg-green-50 border border-green-200 rounded-md p-2 text-sm">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      Signal sent! Zone priority is now {lastSignalScore.toFixed(0)}.
                    </div>
                  )}

                  <Button
                    size="lg"
                    className="w-full sm:w-auto mt-2"
                    onClick={handleSignal}
                    disabled={isSignaling || signalMutation.isPending}
                    data-testid="signal-btn"
                  >
                    {isSignaling
                      ? "Sending…"
                      : isOnline
                      ? "Send Water Need Signal"
                      : "Queue Water Need Signal"}
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-green-500" />
                  Active Humanitarian Providers in Your Zone
                </CardTitle>
              </CardHeader>
              <CardContent>
                {zone.activeNgoProviders && zone.activeNgoProviders.length > 0 ? (
                  <ul className="space-y-3">
                    {zone.activeNgoProviders.map(p => (
                      <li
                        key={p.id}
                        className="flex items-center justify-between p-3 border rounded-md"
                      >
                        <span className="font-medium">{p.companyName}</span>
                        {p.activeDriverCount !== undefined && (
                          <span className="text-sm text-muted-foreground">
                            {p.activeDriverCount} drivers
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted-foreground text-sm italic">
                    No providers currently assigned to this zone.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        ) : (
          <div className="text-center py-16 text-muted-foreground border rounded-lg">
            <Droplets className="mx-auto h-8 w-8 mb-2 opacity-40" />
            <p>No zone assigned yet. Contact your NGO for registration.</p>
          </div>
        )}
      </div>
    </Shell>
  );
}

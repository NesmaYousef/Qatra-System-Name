import { useGetMyCitizenZone, getGetMyCitizenZoneQueryKey, useSendWaterNeedSignal, getGetMyCitizenZoneQueryKey as invalidateCitizenZone } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Shell } from "@/components/layout/Shell";
import { Droplets, Clock, AlertTriangle, ShieldCheck } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";

export default function CitizenDashboard() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [isSignaling, setIsSignaling] = useState(false);
  
  const { data: zone, isLoading } = useGetMyCitizenZone({ query: { queryKey: getGetMyCitizenZoneQueryKey() } });
  const signalMutation = useSendWaterNeedSignal();

  const handleSignal = async () => {
    if (!zone?.zoneId) return;
    setIsSignaling(true);
    try {
      await signalMutation.mutateAsync();
      toast({ title: "Signal Sent", description: "Your water need has been registered with NGOs." });
      queryClient.invalidateQueries({ queryKey: getGetMyCitizenZoneQueryKey() });
    } catch (e) {
      toast({ title: "Error", description: "Failed to send signal.", variant: "destructive" });
    } finally {
      setIsSignaling(false);
    }
  };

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
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 bg-muted/50 rounded-lg flex flex-col gap-1">
                    <span className="text-sm text-muted-foreground flex items-center gap-1"><AlertTriangle className="w-4 h-4" /> Zone Urgency</span>
                    <span className="text-2xl font-bold text-destructive">{zone.priorityScore.toFixed(0)}</span>
                  </div>
                  <div className="p-4 bg-muted/50 rounded-lg flex flex-col gap-1">
                    <span className="text-sm text-muted-foreground flex items-center gap-1"><Clock className="w-4 h-4" /> Last Delivery</span>
                    <span className="font-medium">{zone.lastDeliveryAt ? new Date(zone.lastDeliveryAt).toLocaleDateString() : "Unknown"}</span>
                  </div>
                </div>

                <div className="bg-primary/5 border border-primary/20 p-6 rounded-lg text-center space-y-4">
                  <div className="mx-auto w-16 h-16 bg-primary/20 rounded-full flex items-center justify-center">
                    <Droplets className="h-8 w-8 text-primary" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold">Request Water Allocation</h3>
                    <p className="text-sm text-muted-foreground mt-1">Signal that your household needs water. This increases the priority score for your zone.</p>
                  </div>
                  <Button 
                    size="lg" 
                    className="w-full sm:w-auto mt-2" 
                    onClick={handleSignal}
                    disabled={isSignaling || signalMutation.isPending}
                  >
                    {isSignaling ? "Sending..." : "Send Water Need Signal"}
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-green-500" />
                  Active Humanitarian Providers
                </CardTitle>
              </CardHeader>
              <CardContent>
                {zone.activeNgoProviders && zone.activeNgoProviders.length > 0 ? (
                  <ul className="space-y-3">
                    {zone.activeNgoProviders.map(p => (
                      <li key={p.id} className="flex items-center justify-between p-3 border rounded-md">
                        <span className="font-medium">{p.companyName}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted-foreground text-sm italic">No providers currently assigned to this zone.</p>
                )}
              </CardContent>
            </Card>
          </div>
        ) : (
          <div>Failed to load zone data. Please ensure you are assigned to a zone.</div>
        )}
      </div>
    </Shell>
  );
}

import { useListProviderSubscriptions, getListProviderSubscriptionsQueryKey } from "@workspace/api-client-react";
import { Shell } from "@/components/layout/Shell";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Users, DollarSign, Calendar } from "lucide-react";

const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  active: "default",
  paused: "secondary",
  cancelled: "outline",
};

export default function ProviderSubscriptions() {
  const { data: subscriptions, isLoading } = useListProviderSubscriptions({ query: { queryKey: getListProviderSubscriptionsQueryKey() } });

  const active = (subscriptions ?? []).filter(s => s.status === "active").length;
  const total = (subscriptions ?? []).length;

  return (
    <Shell role="provider">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold tracking-tight">Subscriptions</h1>
          <div className="flex gap-2">
            <Badge variant="outline">{active} active</Badge>
            <Badge variant="secondary">{total} total</Badge>
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-3">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-20" />)}</div>
        ) : !subscriptions?.length ? (
          <div className="text-center py-16 text-muted-foreground border rounded-lg">
            <Users className="mx-auto h-8 w-8 mb-2 opacity-40" />
            <p>No subscriptions yet</p>
          </div>
        ) : (
          <div className="space-y-3">
            {subscriptions.map(sub => (
              <Card key={sub.id} data-testid="subscription-card" className={`border-l-4 ${sub.status === "active" ? "border-l-green-500" : "border-l-gray-300"}`}>
                <CardContent className="pt-4 flex items-center justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{sub.planName}</span>
                      <Badge variant={STATUS_VARIANT[sub.status] ?? "outline"}>{sub.status}</Badge>
                    </div>
                    <div className="flex gap-4 text-sm text-muted-foreground">
                      {sub.pricePerDelivery && <span className="flex items-center gap-1"><DollarSign className="h-3.5 w-3.5" />${sub.pricePerDelivery}/delivery</span>}
                      {sub.frequency && <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" />{sub.frequency}</span>}
                      <span>Citizen: {sub.citizenId.slice(0, 8)}</span>
                    </div>
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {new Date(sub.createdAt).toLocaleDateString()}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </Shell>
  );
}

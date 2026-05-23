import { useListCitizenDeliveries, getListCitizenDeliveriesQueryKey } from "@workspace/api-client-react";
import { Shell } from "@/components/layout/Shell";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import { Truck, ChevronRight, Calendar } from "lucide-react";

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700",
  delivered: "bg-green-100 text-green-700",
};

export default function CitizenDeliveries() {
  const { data: deliveries, isLoading } = useListCitizenDeliveries({ query: { queryKey: getListCitizenDeliveriesQueryKey() } });

  return (
    <Shell role="citizen">
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-tight">Delivery History</h1>

        {isLoading ? (
          <div className="space-y-3">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-20" />)}</div>
        ) : !deliveries?.length ? (
          <div className="text-center py-20 text-muted-foreground">
            <Truck className="mx-auto h-10 w-10 mb-3 opacity-40" />
            <p>No deliveries yet</p>
          </div>
        ) : (
          <div className="space-y-3">
            {deliveries.map(delivery => (
              <Link key={delivery.id} href={`/citizen/deliveries/${delivery.id}`} data-testid="delivery-link">
                <Card className={`hover:shadow-md transition-shadow cursor-pointer border-l-4 ${delivery.status === "delivered" ? "border-l-green-500" : "border-l-amber-400"}`}>
                  <CardContent className="pt-4 flex items-center justify-between">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{delivery.providerName ?? "Provider"}</span>
                        <Badge variant="outline" className="text-xs">{delivery.chain}</Badge>
                        <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_COLORS[delivery.status] ?? "bg-gray-100 text-gray-600"}`}>{delivery.status}</span>
                      </div>
                      <div className="flex gap-3 text-sm text-muted-foreground">
                        {delivery.zoneName && <span>{delivery.zoneName}</span>}
                        {delivery.deliveredAt && <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" />{new Date(delivery.deliveredAt).toLocaleDateString()}</span>}
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </Shell>
  );
}

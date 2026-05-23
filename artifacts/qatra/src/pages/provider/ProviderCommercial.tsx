import {
  useGetCommercialDashboard,
  useListProviderOrders,
  useDispatchOrderDriver,
  useListProviderDrivers,
  getGetCommercialDashboardQueryKey,
  getListProviderOrdersQueryKey,
  getListProviderDriversQueryKey,
} from "@workspace/api-client-react";
import { Shell } from "@/components/layout/Shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useQueryClient } from "@tanstack/react-query";
import { DollarSign, ShoppingCart, Users, Droplets, Clock } from "lucide-react";
import { useState } from "react";

const ORDER_STATUS: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700",
  dispatched: "bg-blue-100 text-blue-700",
  delivered: "bg-green-100 text-green-700",
  cancelled: "bg-gray-100 text-gray-600",
};

export default function ProviderCommercial() {
  const queryClient = useQueryClient();
  const { data: dashboard, isLoading: dashLoading } = useGetCommercialDashboard({ query: { queryKey: getGetCommercialDashboardQueryKey() } });
  const { data: orders, isLoading: ordersLoading } = useListProviderOrders(undefined, { query: { queryKey: getListProviderOrdersQueryKey() } });
  const { data: drivers } = useListProviderDrivers({ status: "active" }, { query: { queryKey: getListProviderDriversQueryKey({ status: "active" }) } });
  const dispatch = useDispatchOrderDriver();
  const [dispatchingOrder, setDispatchingOrder] = useState<string | null>(null);
  const [driverSelections, setDriverSelections] = useState<Record<string, string>>({});

  function handleDispatch(orderId: string) {
    const driverId = driverSelections[orderId];
    if (!driverId) return;
    dispatch.mutate({ orderId, data: { driverId } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListProviderOrdersQueryKey() });
        setDispatchingOrder(null);
      },
    });
  }

  return (
    <Shell role="provider">
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-tight">Commercial Operations</h1>

        {dashLoading ? (
          <div className="grid gap-4 md:grid-cols-3"><Skeleton className="h-28" /><Skeleton className="h-28" /><Skeleton className="h-28" /></div>
        ) : dashboard && (
          <div className="grid gap-4 md:grid-cols-3">
            <Card className="border-l-4 border-l-emerald-500">
              <CardContent className="pt-4">
                <div className="flex items-center gap-2 mb-1"><DollarSign className="h-4 w-4 text-emerald-600" /><span className="text-sm text-muted-foreground">Revenue</span></div>
                <div className="text-3xl font-bold">${(dashboard.revenueTotal ?? 0).toLocaleString()}</div>
              </CardContent>
            </Card>
            <Card className="border-l-4 border-l-blue-500">
              <CardContent className="pt-4">
                <div className="flex items-center gap-2 mb-1"><ShoppingCart className="h-4 w-4 text-blue-500" /><span className="text-sm text-muted-foreground">Orders</span></div>
                <div className="text-3xl font-bold">{dashboard.ordersThisMonth ?? 0}</div>
              </CardContent>
            </Card>
            <Card className="border-l-4 border-l-purple-500">
              <CardContent className="pt-4">
                <div className="flex items-center gap-2 mb-1"><Users className="h-4 w-4 text-purple-500" /><span className="text-sm text-muted-foreground">Subscriptions</span></div>
                <div className="text-3xl font-bold">{dashboard.activeSubscriptions ?? 0}</div>
              </CardContent>
            </Card>
          </div>
        )}

        <div className="space-y-4">
          <h2 className="text-lg font-semibold">Order Queue</h2>
          {ordersLoading ? (
            <div className="space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-24" />)}</div>
          ) : !orders?.length ? (
            <div className="text-center py-12 text-muted-foreground border rounded-lg">
              <ShoppingCart className="mx-auto h-8 w-8 mb-2 opacity-40" />
              <p>No orders yet</p>
            </div>
          ) : (
            <div className="space-y-3">
              {orders.map(order => (
                <Card key={order.id} data-testid="order-card" className="border">
                  <CardContent className="pt-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-muted-foreground">{order.id.slice(0, 8)}</span>
                          <span className={`text-xs px-2 py-0.5 rounded-full ${ORDER_STATUS[order.status] ?? ""}`}>{order.status}</span>
                        </div>
                        <div className="flex gap-4 text-sm text-muted-foreground">
                          {order.quantityLiters && <span className="flex items-center gap-1"><Droplets className="h-3.5 w-3.5" />{order.quantityLiters} L</span>}
                          {order.totalAmount && <span className="flex items-center gap-1"><DollarSign className="h-3.5 w-3.5" />{order.totalAmount}</span>}
                          <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{new Date(order.createdAt).toLocaleDateString()}</span>
                        </div>
                        {dispatchingOrder === order.id && (
                          <div className="flex gap-2 mt-2">
                            <Select value={driverSelections[order.id] ?? ""} onValueChange={v => setDriverSelections(prev => ({ ...prev, [order.id]: v }))}>
                              <SelectTrigger className="w-48" data-testid="driver-select"><SelectValue placeholder="Select driver" /></SelectTrigger>
                              <SelectContent>
                                {(drivers ?? []).map(d => <SelectItem key={d.id} value={d.id}>{d.firstName ?? d.id.slice(0, 8)}</SelectItem>)}
                              </SelectContent>
                            </Select>
                            <Button size="sm" onClick={() => handleDispatch(order.id)} disabled={!driverSelections[order.id] || dispatch.isPending} data-testid="confirm-dispatch-btn">
                              Dispatch
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => setDispatchingOrder(null)}>Cancel</Button>
                          </div>
                        )}
                      </div>
                      {order.status === "pending" && dispatchingOrder !== order.id && (
                        <Button size="sm" onClick={() => setDispatchingOrder(order.id)} data-testid={`dispatch-btn-${order.id}`}>
                          Dispatch
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </Shell>
  );
}

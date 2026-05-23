import {
  useListCitizenOrders,
  usePlaceDeliveryOrder,
  useListCitizenProviders,
  getListCitizenOrdersQueryKey,
  getListCitizenProvidersQueryKey,
} from "@workspace/api-client-react";
import { Shell } from "@/components/layout/Shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useQueryClient } from "@tanstack/react-query";
import { useForm, Controller } from "react-hook-form";
import { useState } from "react";
import { ShoppingCart, Plus, Droplets, DollarSign, Clock } from "lucide-react";

interface OrderForm {
  providerId: string;
  quantityLiters: number;
}

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-amber-100 text-amber-700",
  dispatched: "bg-blue-100 text-blue-700",
  delivered: "bg-green-100 text-green-700",
  cancelled: "bg-gray-100 text-gray-600",
};

export default function CitizenOrders() {
  const queryClient = useQueryClient();
  const { data: orders, isLoading } = useListCitizenOrders({ query: { queryKey: getListCitizenOrdersQueryKey() } });
  const { data: providers } = useListCitizenProviders({ query: { queryKey: getListCitizenProvidersQueryKey() } });
  const placeOrder = usePlaceDeliveryOrder();
  const [showForm, setShowForm] = useState(false);
  const { register, handleSubmit, control, reset, formState: { errors } } = useForm<OrderForm>();

  function onSubmit(values: OrderForm) {
    placeOrder.mutate({
      data: {
        providerId: values.providerId,
        quantityLiters: values.quantityLiters,
        mockPaymentToken: "mock_pay_" + Date.now(),
      }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListCitizenOrdersQueryKey() });
        setShowForm(false);
        reset();
      },
    });
  }

  return (
    <Shell role="citizen">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold tracking-tight">My Orders</h1>
          <Button onClick={() => setShowForm(v => !v)} data-testid="place-order-btn">
            <Plus className="h-4 w-4 mr-2" />Place Order
          </Button>
        </div>

        {showForm && (
          <Card className="border-primary/30">
            <CardHeader><CardTitle className="text-base">New Order</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div className="grid gap-1.5">
                  <Label>Provider *</Label>
                  <Controller name="providerId" control={control} rules={{ required: true }} render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger data-testid="provider-select"><SelectValue placeholder="Select provider" /></SelectTrigger>
                      <SelectContent>
                        {(providers ?? []).map(p => <SelectItem key={p.id} value={p.id}>{p.companyName}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  )} />
                  {errors.providerId && <p className="text-sm text-destructive">Provider required</p>}
                </div>
                <div className="grid gap-1.5">
                  <Label>Quantity (liters) *</Label>
                  <Input type="number" min="1" step="1" {...register("quantityLiters", { required: true, valueAsNumber: true })} placeholder="e.g. 200" data-testid="quantity-input" />
                  {errors.quantityLiters && <p className="text-sm text-destructive">Quantity required</p>}
                </div>
                <div className="flex gap-3">
                  <Button type="submit" disabled={placeOrder.isPending} data-testid="order-submit">
                    {placeOrder.isPending ? "Placing..." : "Place Order"}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {isLoading ? (
          <div className="space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-20" />)}</div>
        ) : !orders?.length ? (
          <div className="text-center py-16 text-muted-foreground border rounded-lg">
            <ShoppingCart className="mx-auto h-8 w-8 mb-2 opacity-40" />
            <p>No orders yet</p>
          </div>
        ) : (
          <div className="space-y-3">
            {orders.map(order => (
              <Card key={order.id} data-testid="order-card" className={`border-l-4 ${order.status === "delivered" ? "border-l-green-500" : order.status === "dispatched" ? "border-l-blue-500" : "border-l-amber-400"}`}>
                <CardContent className="pt-4 flex items-center justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{order.providerName ?? "Provider"}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_COLORS[order.status] ?? ""}`}>{order.status}</span>
                    </div>
                    <div className="flex gap-4 text-sm text-muted-foreground">
                      {order.quantityLiters && <span className="flex items-center gap-1"><Droplets className="h-3.5 w-3.5" />{order.quantityLiters} L</span>}
                      {order.totalAmount && <span className="flex items-center gap-1"><DollarSign className="h-3.5 w-3.5" />${order.totalAmount}</span>}
                      <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{new Date(order.createdAt).toLocaleDateString()}</span>
                    </div>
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

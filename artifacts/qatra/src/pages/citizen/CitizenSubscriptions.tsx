import {
  useListCitizenSubscriptions,
  useSubscribeToCitizenProvider,
  useCancelCitizenSubscription,
  useListCitizenProviders,
  getListCitizenSubscriptionsQueryKey,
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
import { Users, Plus, DollarSign, Calendar, X } from "lucide-react";

interface SubForm {
  providerId: string;
  planName: string;
  frequency: string;
}

const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  active: "default",
  paused: "secondary",
  cancelled: "outline",
};

export default function CitizenSubscriptions() {
  const queryClient = useQueryClient();
  const { data: subscriptions, isLoading } = useListCitizenSubscriptions({ query: { queryKey: getListCitizenSubscriptionsQueryKey() } });
  const { data: providers } = useListCitizenProviders({ query: { queryKey: getListCitizenProvidersQueryKey() } });
  const subscribe = useSubscribeToCitizenProvider();
  const cancel = useCancelCitizenSubscription();
  const [showForm, setShowForm] = useState(false);
  const { register, handleSubmit, control, reset, formState: { errors } } = useForm<SubForm>();

  function onSubmit(values: SubForm) {
    subscribe.mutate({
      data: {
        providerId: values.providerId,
        planName: values.planName,
        frequency: values.frequency as any,
        mockPaymentToken: "mock_tok_" + Date.now(),
      }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListCitizenSubscriptionsQueryKey() });
        setShowForm(false);
        reset();
      },
    });
  }

  function handleCancel(id: string) {
    if (!confirm("Cancel this subscription?")) return;
    cancel.mutate({ id }, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getListCitizenSubscriptionsQueryKey() }),
    });
  }

  return (
    <Shell role="citizen">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold tracking-tight">My Subscriptions</h1>
          <Button onClick={() => setShowForm(v => !v)} data-testid="new-sub-btn">
            <Plus className="h-4 w-4 mr-2" />New Subscription
          </Button>
        </div>

        {showForm && (
          <Card className="border-primary/30">
            <CardHeader><CardTitle className="text-base">New Subscription</CardTitle></CardHeader>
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
                </div>
                <div className="grid gap-1.5">
                  <Label>Plan Name *</Label>
                  <Input {...register("planName", { required: true })} placeholder="e.g. Weekly 500L" data-testid="plan-name-input" />
                </div>
                <div className="grid gap-1.5">
                  <Label>Frequency</Label>
                  <Controller name="frequency" control={control} render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger data-testid="frequency-select"><SelectValue placeholder="Select frequency" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="weekly">Weekly</SelectItem>
                        <SelectItem value="biweekly">Biweekly</SelectItem>
                        <SelectItem value="monthly">Monthly</SelectItem>
                      </SelectContent>
                    </Select>
                  )} />
                </div>
                <div className="flex gap-3">
                  <Button type="submit" disabled={subscribe.isPending} data-testid="subscribe-submit">
                    {subscribe.isPending ? "Subscribing..." : "Subscribe"}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {isLoading ? (
          <div className="space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-20" />)}</div>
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
                      <span>{sub.providerName ?? "Provider"}</span>
                      {sub.pricePerDelivery && <span className="flex items-center gap-1"><DollarSign className="h-3.5 w-3.5" />${sub.pricePerDelivery}/delivery</span>}
                      {sub.frequency && <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" />{sub.frequency}</span>}
                    </div>
                  </div>
                  {sub.status === "active" && (
                    <Button size="sm" variant="ghost" onClick={() => handleCancel(sub.id)} disabled={cancel.isPending} data-testid={`cancel-sub-${sub.id}`}>
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </Shell>
  );
}

import { useListAvailableProviders, useGetProviderPerformance } from "@workspace/api-client-react";
import { Shell } from "@/components/layout/Shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Building2, TrendingUp, CheckCircle } from "lucide-react";

function ProviderCard({ provider }: { provider: { id: string; companyName: string; status: string; operatingModes: string[] } }) {
  const { data: perf } = useGetProviderPerformance(provider.id);

  return (
    <Card data-testid="provider-card" className="border-l-4 border-l-primary">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <Building2 className="h-4 w-4 text-primary" />
            {provider.companyName}
          </CardTitle>
          <Badge variant="default">{provider.status}</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        <div className="flex gap-2 flex-wrap">
          {provider.operatingModes.map(m => (
            <Badge key={m} variant="outline" className="text-xs">{m}</Badge>
          ))}
        </div>
        {perf && (
          <div className="grid grid-cols-2 gap-2 text-muted-foreground pt-1">
            <div className="flex items-center gap-1">
              <CheckCircle className="h-3.5 w-3.5 text-green-600" />
              <span>{Math.round((perf.completionRate ?? 0) * 100)}% completion</span>
            </div>
            <div className="flex items-center gap-1">
              <TrendingUp className="h-3.5 w-3.5 text-blue-500" />
              <span>{Math.round((perf.onTimeRate ?? 0) * 100)}% on-time</span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function NgoProviders() {
  const { data: providers, isLoading } = useListAvailableProviders();

  return (
    <Shell role="ngo">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold tracking-tight">Available Providers</h1>
          <Badge variant="outline">{providers?.length ?? 0} providers</Badge>
        </div>

        {isLoading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-40" />)}
          </div>
        ) : !providers?.length ? (
          <div className="text-center py-20 text-muted-foreground">
            <Building2 className="mx-auto h-10 w-10 mb-3 opacity-40" />
            <p>No approved providers yet</p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {providers.map(p => <ProviderCard key={p.id} provider={p} />)}
          </div>
        )}
      </div>
    </Shell>
  );
}

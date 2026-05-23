import { useListCitizenProviders, getListCitizenProvidersQueryKey } from "@workspace/api-client-react";
import { Shell } from "@/components/layout/Shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import { Building2, Truck } from "lucide-react";

export default function CitizenProviders() {
  const { data: providers, isLoading } = useListCitizenProviders({ query: { queryKey: getListCitizenProvidersQueryKey() } });

  return (
    <Shell role="citizen">
      <div className="space-y-6">
        <h1 className="text-2xl font-bold tracking-tight">Water Providers</h1>

        {isLoading ? (
          <div className="grid gap-4 md:grid-cols-2">
            {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-36" />)}
          </div>
        ) : !providers?.length ? (
          <div className="text-center py-20 text-muted-foreground">
            <Building2 className="mx-auto h-10 w-10 mb-3 opacity-40" />
            <p>No commercial providers in your zone yet</p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {providers.map(provider => (
              <Card key={provider.id} data-testid="provider-card" className="border-l-4 border-l-primary">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Building2 className="h-4 w-4 text-primary" />
                      {provider.companyName}
                    </CardTitle>
                    <Badge variant="default">active</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex gap-2 flex-wrap">
                    {provider.operatingModes.map(m => (
                      <Badge key={m} variant="outline" className="text-xs">{m}</Badge>
                    ))}
                  </div>
                  {provider.activeDriverCount !== undefined && (
                    <div className="flex items-center gap-1 text-sm text-muted-foreground">
                      <Truck className="h-3.5 w-3.5" />
                      <span>{provider.activeDriverCount} active drivers</span>
                    </div>
                  )}
                  <div className="flex gap-2">
                    <Button asChild size="sm" className="flex-1" data-testid={`subscribe-btn-${provider.id}`}>
                      <Link href="/citizen/subscriptions">Subscribe</Link>
                    </Button>
                    <Button asChild size="sm" variant="outline" className="flex-1" data-testid={`order-btn-${provider.id}`}>
                      <Link href="/citizen/orders">Order Now</Link>
                    </Button>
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

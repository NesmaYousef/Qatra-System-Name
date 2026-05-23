import { Link } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Building2, Truck, User, MapPin } from "lucide-react";

export function RoleSelect() {
  return (
    <div className="min-h-screen bg-muted/30 flex items-center justify-center p-4">
      <div className="max-w-4xl w-full space-y-8">
        <div className="text-center space-y-2">
          <h1 className="text-4xl font-bold tracking-tight">Welcome to Qatra</h1>
          <p className="text-xl text-muted-foreground">Select your role to continue</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Link href="/apply/ngo">
            <Card className="hover-elevate cursor-pointer h-full transition-all border-l-4 border-l-blue-500">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Building2 className="h-6 w-6 text-blue-500" />
                  NGO / Aid Organization
                </CardTitle>
                <CardDescription>
                  Manage water distribution zones, create tasks, and track delivery across regions.
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>

          <Link href="/apply/provider">
            <Card className="hover-elevate cursor-pointer h-full transition-all border-l-4 border-l-amber-500">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Truck className="h-6 w-6 text-amber-500" />
                  Service Provider
                </CardTitle>
                <CardDescription>
                  Fulfill humanitarian tasks or manage commercial water delivery operations.
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>

          <Link href="/apply/driver">
            <Card className="hover-elevate cursor-pointer h-full transition-all border-l-4 border-l-green-500">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="h-6 w-6 text-green-500" />
                  Driver
                </CardTitle>
                <CardDescription>
                  Receive routes, complete deliveries, and submit proof of delivery.
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>

          <Link href="/register/citizen">
            <Card className="hover-elevate cursor-pointer h-full transition-all border-l-4 border-l-purple-500">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MapPin className="h-6 w-6 text-purple-500" />
                  Citizen
                </CardTitle>
                <CardDescription>
                  Request water drops, track schedules, and order commercial deliveries.
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>
        </div>
      </div>
    </div>
  );
}

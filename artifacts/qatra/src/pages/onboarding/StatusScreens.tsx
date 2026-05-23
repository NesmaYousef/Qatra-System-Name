import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { LogOut, Clock, XCircle } from "lucide-react";
import { useAuth } from "@workspace/replit-auth-web";
import { useGetMyRole } from "@workspace/api-client-react";

export function PendingScreen() {
  const { logout } = useAuth();
  
  return (
    <div className="min-h-screen bg-muted/30 flex items-center justify-center p-4">
      <Card className="max-w-md w-full border-l-4 border-l-amber-500">
        <CardHeader className="text-center pb-2">
          <div className="mx-auto w-12 h-12 bg-amber-100 dark:bg-amber-900/30 rounded-full flex items-center justify-center mb-4">
            <Clock className="h-6 w-6 text-amber-600 dark:text-amber-500" />
          </div>
          <CardTitle className="text-2xl">Application Pending</CardTitle>
          <CardDescription className="text-base">
            Your application is currently under review by our operations team.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-center text-sm text-muted-foreground pt-4">
          <p>This usually takes 1-2 business days. We will notify you once your account has been approved and activated for field operations.</p>
        </CardContent>
        <CardFooter className="flex justify-center pt-6">
          <Button variant="outline" onClick={() => logout()} className="gap-2">
            <LogOut className="h-4 w-4" />
            Sign Out
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}

export function RejectedScreen() {
  const { logout } = useAuth();
  
  return (
    <div className="min-h-screen bg-muted/30 flex items-center justify-center p-4">
      <Card className="max-w-md w-full border-l-4 border-l-destructive">
        <CardHeader className="text-center pb-2">
          <div className="mx-auto w-12 h-12 bg-destructive/10 rounded-full flex items-center justify-center mb-4">
            <XCircle className="h-6 w-6 text-destructive" />
          </div>
          <CardTitle className="text-2xl">Application Rejected</CardTitle>
          <CardDescription className="text-base">
            Unfortunately, your application to join the Qatra network has not been approved.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-center text-sm text-muted-foreground pt-4">
          <p>Please contact operations support if you believe this was a mistake or require further clarification.</p>
        </CardContent>
        <CardFooter className="flex justify-center pt-6">
          <Button variant="outline" onClick={() => logout()} className="gap-2">
            <LogOut className="h-4 w-4" />
            Sign Out
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}

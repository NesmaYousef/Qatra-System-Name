import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useApplyAsDriver } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { User } from "lucide-react";

const formSchema = z.object({
  driverType: z.enum(["owned", "independent"]),
  providerId: z.string().optional(),
  phone: z.string().min(5, "Phone number is required"),
  vehicleType: z.string().min(2, "Vehicle type is required"),
}).refine(data => {
  if (data.driverType === "owned" && !data.providerId) {
    return false;
  }
  return true;
}, {
  message: "Provider ID is required for owned drivers",
  path: ["providerId"],
});

export default function ApplyDriver() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const applyDriver = useApplyAsDriver();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      driverType: "independent",
      providerId: "",
      phone: "",
      vehicleType: "Tanker",
    },
  });

  const driverType = form.watch("driverType");

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    applyDriver.mutate({ data: values }, {
      onSuccess: () => {
        toast({ title: "Application Submitted", description: "Your Driver application is pending review." });
        setLocation("/pending");
      },
      onError: (error) => {
        toast({ title: "Submission Failed", description: error.message || "An error occurred.", variant: "destructive" });
      }
    });
  };

  return (
    <div className="min-h-screen bg-muted/30 flex items-center justify-center p-4">
      <Card className="max-w-xl w-full border-l-4 border-l-green-500">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-6 w-6 text-green-500" />
            Apply as Driver
          </CardTitle>
          <CardDescription>
            Join the delivery fleet as an independent contractor or company driver.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <FormField
                control={form.control}
                name="driverType"
                render={({ field }) => (
                  <FormItem className="space-y-3">
                    <FormLabel>Driver Type</FormLabel>
                    <FormControl>
                      <RadioGroup
                        onValueChange={field.onChange}
                        defaultValue={field.value}
                        className="flex flex-col space-y-1"
                      >
                        <FormItem className="flex items-center space-x-3 space-y-0">
                          <FormControl>
                            <RadioGroupItem value="independent" />
                          </FormControl>
                          <FormLabel className="font-normal">
                            Independent (Find work on the platform)
                          </FormLabel>
                        </FormItem>
                        <FormItem className="flex items-center space-x-3 space-y-0">
                          <FormControl>
                            <RadioGroupItem value="owned" />
                          </FormControl>
                          <FormLabel className="font-normal">
                            Company Driver (Employed by a Provider)
                          </FormLabel>
                        </FormItem>
                      </RadioGroup>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              {driverType === "owned" && (
                <FormField
                  control={form.control}
                  name="providerId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Provider Code</FormLabel>
                      <FormControl>
                        <Input placeholder="Enter the ID provided by your employer" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone Number</FormLabel>
                      <FormControl>
                        <Input placeholder="+970..." {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="vehicleType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Vehicle Type</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. 5000L Tanker" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <Button type="submit" className="w-full" disabled={applyDriver.isPending}>
                {applyDriver.isPending ? "Submitting..." : "Submit Application"}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}

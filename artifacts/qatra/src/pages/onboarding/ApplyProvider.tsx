import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useApplyAsProvider } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Truck } from "lucide-react";

const formSchema = z.object({
  companyName: z.string().min(2, "Company name is required"),
  contactEmail: z.string().email("Valid email is required"),
  description: z.string().min(10, "Please provide a brief description"),
  operatingModes: z.array(z.enum(["humanitarian", "commercial"])).min(1, "Select at least one operating mode"),
});

export default function ApplyProvider() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const applyProvider = useApplyAsProvider();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      companyName: "",
      contactEmail: "",
      description: "",
      operatingModes: ["humanitarian"],
    },
  });

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    applyProvider.mutate({ data: values }, {
      onSuccess: () => {
        toast({ title: "Application Submitted", description: "Your Provider application is pending review." });
        setLocation("/pending");
      },
      onError: (error) => {
        toast({ title: "Submission Failed", description: error.message || "An error occurred.", variant: "destructive" });
      }
    });
  };

  return (
    <div className="min-h-screen bg-muted/30 flex items-center justify-center p-4">
      <Card className="max-w-xl w-full border-l-4 border-l-amber-500">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Truck className="h-6 w-6 text-amber-500" />
            Apply as Service Provider
          </CardTitle>
          <CardDescription>
            Register your water delivery service to fulfill tasks and orders.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <FormField
                control={form.control}
                name="companyName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Company Name</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. Al-Aqsa Water Delivery" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="contactEmail"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Contact Email</FormLabel>
                    <FormControl>
                      <Input type="email" placeholder="contact@provider.com" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="operatingModes"
                render={() => (
                  <FormItem>
                    <div className="mb-4">
                      <FormLabel className="text-base">Operating Modes</FormLabel>
                      <CardDescription>How will your business operate on Qatra?</CardDescription>
                    </div>
                    <div className="flex flex-col gap-4">
                      <FormField
                        control={form.control}
                        name="operatingModes"
                        render={({ field }) => {
                          return (
                            <FormItem
                              key="humanitarian"
                              className="flex flex-row items-start space-x-3 space-y-0"
                            >
                              <FormControl>
                                <Checkbox
                                  checked={field.value?.includes("humanitarian")}
                                  onCheckedChange={(checked) => {
                                    return checked
                                      ? field.onChange([...field.value, "humanitarian"])
                                      : field.onChange(
                                          field.value?.filter(
                                            (value) => value !== "humanitarian"
                                          )
                                        )
                                  }}
                                />
                              </FormControl>
                              <div className="space-y-1 leading-none">
                                <FormLabel>Humanitarian Mode</FormLabel>
                                <p className="text-sm text-muted-foreground">Fulfill tasks assigned and paid for by NGOs</p>
                              </div>
                            </FormItem>
                          )
                        }}
                      />
                      <FormField
                        control={form.control}
                        name="operatingModes"
                        render={({ field }) => {
                          return (
                            <FormItem
                              key="commercial"
                              className="flex flex-row items-start space-x-3 space-y-0"
                            >
                              <FormControl>
                                <Checkbox
                                  checked={field.value?.includes("commercial")}
                                  onCheckedChange={(checked) => {
                                    return checked
                                      ? field.onChange([...field.value, "commercial"])
                                      : field.onChange(
                                          field.value?.filter(
                                            (value) => value !== "commercial"
                                          )
                                        )
                                  }}
                                />
                              </FormControl>
                              <div className="space-y-1 leading-none">
                                <FormLabel>Commercial Mode</FormLabel>
                                <p className="text-sm text-muted-foreground">Accept paid orders and subscriptions directly from citizens</p>
                              </div>
                            </FormItem>
                          )
                        }}
                      />
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Fleet & Capabilities</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Describe your water trucks, capacity, and operational areas..."
                        className="resize-none"
                        {...field} 
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Button type="submit" className="w-full" disabled={applyProvider.isPending}>
                {applyProvider.isPending ? "Submitting..." : "Submit Application"}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}

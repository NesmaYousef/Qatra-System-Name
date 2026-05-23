import { useState } from "react";
import { CreditCard, Lock } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface MockPaymentCardProps {
  onConfirm: (token: string) => void;
  onCancel: () => void;
  isSubmitting?: boolean;
  submitLabel?: string;
  amount?: string;
}

function formatCardNumber(value: string) {
  return value.replace(/\D/g, "").slice(0, 16).replace(/(.{4})/g, "$1 ").trim();
}

function formatExpiry(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 4);
  if (digits.length >= 3) return digits.slice(0, 2) + "/" + digits.slice(2);
  return digits;
}

export function MockPaymentCard({ onConfirm, onCancel, isSubmitting, submitLabel = "Pay", amount }: MockPaymentCardProps) {
  const [cardNumber, setCardNumber] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvc, setCvc] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  function validate() {
    const e: Record<string, string> = {};
    const raw = cardNumber.replace(/\s/g, "");
    if (raw.length < 16) e.cardNumber = "Enter a 16-digit card number";
    if (expiry.length < 5) e.expiry = "Enter expiry as MM/YY";
    if (cvc.length < 3) e.cvc = "Enter a 3-digit CVC";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    const token = `mock_tok_${Date.now()}`;
    onConfirm(token);
  }

  return (
    <Card className="border-primary/30 max-w-md">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <CreditCard className="h-4 w-4 text-primary" />
          Payment Details
          <span className="ml-auto flex items-center gap-1 text-xs text-muted-foreground font-normal">
            <Lock className="h-3 w-3" /> Mock — no real charge
          </span>
        </CardTitle>
        {amount && <p className="text-sm text-muted-foreground">Amount: <span className="font-semibold text-foreground">{amount}</span></p>}
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="card-number">Card Number</Label>
            <Input
              id="card-number"
              data-testid="card-number-input"
              placeholder="4242 4242 4242 4242"
              value={cardNumber}
              onChange={e => setCardNumber(formatCardNumber(e.target.value))}
              inputMode="numeric"
              maxLength={19}
              autoComplete="cc-number"
            />
            {errors.cardNumber && <p className="text-xs text-destructive">{errors.cardNumber}</p>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="expiry">Expiry</Label>
              <Input
                id="expiry"
                data-testid="expiry-input"
                placeholder="MM/YY"
                value={expiry}
                onChange={e => setExpiry(formatExpiry(e.target.value))}
                inputMode="numeric"
                maxLength={5}
                autoComplete="cc-exp"
              />
              {errors.expiry && <p className="text-xs text-destructive">{errors.expiry}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cvc">CVC</Label>
              <Input
                id="cvc"
                data-testid="cvc-input"
                placeholder="123"
                value={cvc}
                onChange={e => setCvc(e.target.value.replace(/\D/g, "").slice(0, 3))}
                inputMode="numeric"
                maxLength={3}
                autoComplete="cc-csc"
              />
              {errors.cvc && <p className="text-xs text-destructive">{errors.cvc}</p>}
            </div>
          </div>
          <div className="flex gap-3 pt-1">
            <Button type="submit" disabled={isSubmitting} data-testid="payment-confirm-btn" className="flex-1">
              {isSubmitting ? "Processing…" : submitLabel}
            </Button>
            <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
              Back
            </Button>
          </div>
          <p className="text-xs text-center text-muted-foreground">This is a demo — no card is charged.</p>
        </form>
      </CardContent>
    </Card>
  );
}

import { Router, type Request, type Response } from "express";
import { db } from "@workspace/db";
import { paymentsTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { guardRole } from "../middlewares/requireRole";
import { randomUUID } from "crypto";

const router = Router();

// GET /payments/me — list my payments
router.get("/me", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  const rows = await db
    .select()
    .from(paymentsTable)
    .where(eq(paymentsTable.userId, req.user!.id))
    .orderBy(desc(paymentsTable.createdAt));
  res.json(rows);
});

// POST /payments/initiate — citizen initiates a mock payment
router.post("/initiate", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "citizen")) return;

  const { amount, currency, relatedType, relatedId } = req.body;
  if (!amount) {
    res.status(400).json({ error: "amount is required" });
    return;
  }

  const mockPaymentToken = `mock_${randomUUID().replace(/-/g, "").slice(0, 24)}`;

  const [payment] = await db
    .insert(paymentsTable)
    .values({
      userId: req.user!.id,
      amount: String(amount),
      currency: currency ?? "USD",
      status: "pending",
      relatedType: relatedType ?? null,
      relatedId: relatedId ?? null,
      mockPaymentToken,
    })
    .returning();

  res.status(201).json(payment);
});

// POST /payments/:id/confirm — simulate payment confirmation
router.post("/:id/confirm", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  const { id } = req.params as Record<string, string>;
  const [existing] = await db
    .select()
    .from(paymentsTable)
    .where(eq(paymentsTable.id, id));

  if (!existing) {
    res.status(404).json({ error: "Payment not found" });
    return;
  }
  if (existing.userId !== req.user!.id) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  if (existing.status !== "pending") {
    res.status(400).json({ error: "Payment is not in pending state" });
    return;
  }

  const [payment] = await db
    .update(paymentsTable)
    .set({ status: "completed" })
    .where(eq(paymentsTable.id, id))
    .returning();

  res.json(payment);
});

// GET /payments/:id — get payment detail
router.get("/:id", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  const { id } = req.params as Record<string, string>;
  const [payment] = await db
    .select()
    .from(paymentsTable)
    .where(eq(paymentsTable.id, id));

  if (!payment) {
    res.status(404).json({ error: "Payment not found" });
    return;
  }
  if (payment.userId !== req.user!.id) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  res.json(payment);
});

export default router;

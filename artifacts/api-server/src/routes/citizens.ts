import { Router, type Request, type Response } from "express";
import { db } from "@workspace/db";
import {
  citizensTable,
  zonesTable,
  signalsTable,
  providersTable,
  subscriptionsTable,
  deliveryOrdersTable,
  driverTasksTable,
  deliveryProofsTable,
  gpsPositionsTable,
  userRolesTable,
} from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import { guardRole } from "../middlewares/requireRole";
import { createNotification } from "../lib/events";

const router = Router();

async function getCitizenForUser(userId: string) {
  const [c] = await db.select().from(citizensTable).where(eq(citizensTable.userId, userId));
  return c ?? null;
}

// POST /citizens/register
router.post("/register", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Not authenticated" }); return; }
  const { zoneId, lat, lng } = req.body;
  if (!zoneId) { res.status(400).json({ error: "zoneId required" }); return; }
  const [citizen] = await db.insert(citizensTable).values({
    userId: req.user!.id,
    zoneId,
    lat: lat ? String(lat) : null,
    lng: lng ? String(lng) : null,
  }).returning();
  await db.insert(userRolesTable).values({ userId: req.user!.id, role: "citizen", status: "approved", profileId: citizen.id })
    .onConflictDoUpdate({ target: userRolesTable.userId, set: { role: "citizen", status: "approved", profileId: citizen.id, updatedAt: new Date() } });
  const [zone] = await db.select().from(zonesTable).where(eq(zonesTable.id, zoneId));
  res.status(201).json({ ...citizen, zoneName: zone?.name ?? null });
});

// GET /citizens/me
router.get("/me", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "citizen")) return;
  const citizen = await getCitizenForUser(req.user!.id);
  if (!citizen) { res.status(404).json({ error: "Citizen not found" }); return; }
  const [zone] = await db.select().from(zonesTable).where(eq(zonesTable.id, citizen.zoneId));
  res.json({ ...citizen, zoneName: zone?.name ?? null });
});

// GET /citizens/me/zone
router.get("/me/zone", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "citizen")) return;
  const citizen = await getCitizenForUser(req.user!.id);
  if (!citizen) { res.status(404).json({ error: "Citizen not found" }); return; }
  const [zone] = await db.select().from(zonesTable).where(eq(zonesTable.id, citizen.zoneId));
  if (!zone) { res.status(404).json({ error: "Zone not found" }); return; }
  const days = zone.lastDeliveryAt ? Math.floor((Date.now() - new Date(zone.lastDeliveryAt).getTime()) / 86400000) : null;
  const priorityScore = Math.min(zone.signalCount * 5 + (days ?? 0) * 3, 100);
  res.json({
    zoneId: zone.id,
    zoneName: zone.name,
    priorityScore,
    signalCount: zone.signalCount,
    lastDeliveryAt: zone.lastDeliveryAt?.toISOString() ?? null,
    nextScheduledAt: null,
    activeNgoProviders: [],
  });
});

// POST /citizens/me/signal
router.post("/me/signal", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "citizen")) return;
  const citizen = await getCitizenForUser(req.user!.id);
  if (!citizen) { res.status(404).json({ error: "Citizen not found" }); return; }
  const [signal] = await db.insert(signalsTable).values({ citizenId: citizen.id, zoneId: citizen.zoneId }).returning();

  // Increment zone signal count
  const [zone] = await db.select().from(zonesTable).where(eq(zonesTable.id, citizen.zoneId));
  const newCount = (zone?.signalCount ?? 0) + 1;
  await db.update(zonesTable).set({ signalCount: newCount }).where(eq(zonesTable.id, citizen.zoneId));

  const updatedScore = Math.min(newCount * 5, 100);
  res.status(201).json({
    signalId: signal.id,
    zoneId: citizen.zoneId,
    updatedPriorityScore: updatedScore,
    signalCount: newCount,
  });
});

// GET /citizens/me/providers
router.get("/me/providers", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "citizen")) return;
  const providers = await db.select().from(providersTable).where(eq(providersTable.status, "approved"));
  res.json(providers.map(p => ({
    id: p.id,
    companyName: p.companyName,
    status: p.status,
    operatingModes: p.operatingModes,
    activeDriverCount: 0,
    rating: null,
  })));
});

// GET /citizens/me/subscriptions
router.get("/me/subscriptions", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "citizen")) return;
  const citizen = await getCitizenForUser(req.user!.id);
  if (!citizen) { res.status(404).json({ error: "Citizen not found" }); return; }
  const subs = await db.select({ sub: subscriptionsTable, provider: providersTable })
    .from(subscriptionsTable)
    .leftJoin(providersTable, eq(subscriptionsTable.providerId, providersTable.id))
    .where(eq(subscriptionsTable.citizenId, citizen.id))
    .orderBy(desc(subscriptionsTable.createdAt));
  res.json(subs.map(({ sub, provider }) => ({
    ...sub,
    pricePerDelivery: sub.pricePerDelivery ? Number(sub.pricePerDelivery) : null,
    providerName: provider?.companyName ?? null,
  })));
});

// POST /citizens/me/subscriptions
router.post("/me/subscriptions", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "citizen")) return;
  const citizen = await getCitizenForUser(req.user!.id);
  if (!citizen) { res.status(404).json({ error: "Citizen not found" }); return; }
  const { providerId, planName, frequency, mockPaymentToken } = req.body;
  const [sub] = await db.insert(subscriptionsTable).values({
    citizenId: citizen.id,
    providerId,
    planName,
    frequency: frequency ?? null,
    mockPaymentToken: mockPaymentToken ?? null,
    status: "active",
  }).returning();
  const [provider] = await db.select().from(providersTable).where(eq(providersTable.id, providerId));
  res.status(201).json({ ...sub, pricePerDelivery: sub.pricePerDelivery ? Number(sub.pricePerDelivery) : null, providerName: provider?.companyName ?? null });
});

// DELETE /citizens/me/subscriptions/:id
router.delete("/me/subscriptions/:id", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "citizen")) return;
  const citizen = await getCitizenForUser(req.user!.id);
  if (!citizen) { res.status(404).json({ error: "Citizen not found" }); return; }
  await db.update(subscriptionsTable).set({ status: "cancelled" }).where(and(eq(subscriptionsTable.id, (req.params.id as string)), eq(subscriptionsTable.citizenId, citizen.id)));
  res.status(204).send();
});

// GET /citizens/me/orders
router.get("/me/orders", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "citizen")) return;
  const citizen = await getCitizenForUser(req.user!.id);
  if (!citizen) { res.status(404).json({ error: "Citizen not found" }); return; }
  const orders = await db.select({ order: deliveryOrdersTable, provider: providersTable })
    .from(deliveryOrdersTable)
    .leftJoin(providersTable, eq(deliveryOrdersTable.providerId, providersTable.id))
    .where(eq(deliveryOrdersTable.citizenId, citizen.id))
    .orderBy(desc(deliveryOrdersTable.createdAt));
  res.json(orders.map(({ order, provider }) => ({
    ...order,
    quantityLiters: order.quantityLiters ? Number(order.quantityLiters) : null,
    totalAmount: order.totalAmount ? Number(order.totalAmount) : null,
    providerName: provider?.companyName ?? null,
  })));
});

// POST /citizens/me/orders
router.post("/me/orders", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "citizen")) return;
  const citizen = await getCitizenForUser(req.user!.id);
  if (!citizen) { res.status(404).json({ error: "Citizen not found" }); return; }
  const { providerId, quantityLiters, mockPaymentToken } = req.body;
  const [order] = await db.insert(deliveryOrdersTable).values({
    citizenId: citizen.id,
    providerId,
    quantityLiters: quantityLiters ? String(quantityLiters) : null,
    totalAmount: quantityLiters ? String(Number(quantityLiters) * 0.5) : null,
    mockPaymentToken: mockPaymentToken ?? null,
    status: "pending",
  }).returning();
  const [provider] = await db.select().from(providersTable).where(eq(providersTable.id, providerId));

  // Notify the provider about the new order
  if (provider) {
    await createNotification({
      userId: provider.userId,
      type: "order_placed",
      message: `A new delivery order has been placed for ${quantityLiters ? `${quantityLiters} L` : "an unspecified quantity"} of water.`,
      entityId: order.id,
      entityType: "delivery_order",
    });
  }

  res.status(201).json({ ...order, quantityLiters: order.quantityLiters ? Number(order.quantityLiters) : null, totalAmount: order.totalAmount ? Number(order.totalAmount) : null, providerName: provider?.companyName ?? null });
});

// GET /citizens/me/deliveries
router.get("/me/deliveries", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "citizen")) return;
  const citizen = await getCitizenForUser(req.user!.id);
  if (!citizen) { res.status(404).json({ error: "Citizen not found" }); return; }
  const orders = await db.select({ order: deliveryOrdersTable, task: driverTasksTable, provider: providersTable })
    .from(deliveryOrdersTable)
    .leftJoin(driverTasksTable, eq(deliveryOrdersTable.taskId, driverTasksTable.id))
    .leftJoin(providersTable, eq(deliveryOrdersTable.providerId, providersTable.id))
    .where(eq(deliveryOrdersTable.citizenId, citizen.id))
    .orderBy(desc(deliveryOrdersTable.createdAt));

  res.json(orders.map(({ order, task, provider }) => ({
    id: order.id,
    taskId: order.taskId ?? "",
    chain: "commercial" as const,
    status: task?.status === "delivered" ? "delivered" : order.status === "delivered" ? "delivered" : "pending",
    providerName: provider?.companyName ?? null,
    driverName: null,
    zoneId: null,
    zoneName: null,
    deliveredAt: task?.deliveredAt?.toISOString() ?? null,
  })));
});

// GET /citizens/me/deliveries/:id
router.get("/me/deliveries/:id", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "citizen")) return;
  const citizen = await getCitizenForUser(req.user!.id);
  if (!citizen) { res.status(404).json({ error: "Citizen not found" }); return; }
  const [row] = await db.select({ order: deliveryOrdersTable, task: driverTasksTable, provider: providersTable })
    .from(deliveryOrdersTable)
    .leftJoin(driverTasksTable, eq(deliveryOrdersTable.taskId, driverTasksTable.id))
    .leftJoin(providersTable, eq(deliveryOrdersTable.providerId, providersTable.id))
    .where(and(eq(deliveryOrdersTable.id, (req.params.id as string)), eq(deliveryOrdersTable.citizenId, citizen.id)));
  if (!row) { res.status(404).json({ error: "Delivery not found" }); return; }

  let proof = null;
  if (row.task) {
    const [p] = await db.select().from(deliveryProofsTable).where(eq(deliveryProofsTable.taskId, row.task.id));
    if (p) proof = { id: p.id, taskId: p.taskId, photoUrl: p.photoUrl, signatureUrl: p.signatureUrl ?? null, notes: p.notes ?? null, submittedAt: p.submittedAt.toISOString() };
  }

  res.json({
    id: row.order.id,
    taskId: row.order.taskId ?? "",
    chain: "commercial" as const,
    status: row.task?.status === "delivered" ? "delivered" : "pending",
    providerName: row.provider?.companyName ?? null,
    driverName: null,
    zoneId: null,
    zoneName: null,
    deliveredAt: row.task?.deliveredAt?.toISOString() ?? null,
    proof,
  });
});

// GET /citizens/me/driver-location/:taskId
router.get("/me/driver-location/:taskId", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "citizen")) return;
  const citizen = await getCitizenForUser(req.user!.id);
  if (!citizen) { res.status(404).json({ error: "Citizen not found" }); return; }

  // Verify the task is linked to an order belonging to this citizen
  const [citizenOrder] = await db.select().from(deliveryOrdersTable)
    .where(and(eq(deliveryOrdersTable.citizenId, citizen.id), eq(deliveryOrdersTable.taskId, (req.params.taskId as string))));
  if (!citizenOrder) { res.status(403).json({ error: "Forbidden" }); return; }

  const [task] = await db.select().from(driverTasksTable).where(eq(driverTasksTable.id, (req.params.taskId as string)));
  if (!task) { res.status(404).json({ error: "Task not found" }); return; }
  const [gps] = await db.select().from(gpsPositionsTable)
    .where(eq(gpsPositionsTable.driverId, task.driverId))
    .orderBy(desc(gpsPositionsTable.recordedAt))
    .limit(1);
  if (!gps) { res.status(404).json({ error: "Driver location not available" }); return; }
  res.json({
    driverId: gps.driverId,
    lat: Number(gps.lat),
    lng: Number(gps.lng),
    etaMinutes: 10,
    updatedAt: gps.recordedAt.toISOString(),
  });
});

export default router;

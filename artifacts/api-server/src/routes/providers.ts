import { Router, type Request, type Response } from "express";
import { db } from "@workspace/db";
import {
  providersTable,
  providerNgoTasksTable,
  distributionTasksTable,
  driversTable,
  driverTasksTable,
  gpsPositionsTable,
  zonesTable,
  deliveryOrdersTable,
  subscriptionsTable,
  citizensTable,
  userRolesTable,
  driverInvitationsTable,
} from "@workspace/db";
import { eq, and, desc, sql } from "drizzle-orm";
import { guardRole } from "../middlewares/requireRole";
import { createNotification } from "../lib/events";

const router = Router();

async function getProviderForUser(userId: string) {
  const [p] = await db.select().from(providersTable).where(eq(providersTable.userId, userId));
  return p ?? null;
}

// POST /providers/apply
router.post("/apply", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Not authenticated" }); return; }
  const { companyName, contactEmail, description, operatingModes } = req.body;
  if (!companyName) { res.status(400).json({ error: "companyName required" }); return; }
  const [provider] = await db.insert(providersTable).values({
    userId: req.user!.id,
    companyName,
    contactEmail: contactEmail ?? null,
    description: description ?? null,
    operatingModes: operatingModes ?? ["humanitarian"],
    status: "pending",
  }).returning();
  await db.insert(userRolesTable).values({ userId: req.user!.id, role: "provider", status: "pending", profileId: provider.id })
    .onConflictDoUpdate({ target: userRolesTable.userId, set: { role: "provider", status: "pending", profileId: provider.id, updatedAt: new Date() } });

  // Notify all platform admins about the new application
  const adminRoles = await db.select({ userId: userRolesTable.userId })
    .from(userRolesTable)
    .where(and(eq(userRolesTable.role, "admin"), eq(userRolesTable.status, "approved")));

  await Promise.all(adminRoles.map(a =>
    createNotification({
      userId: a.userId,
      type: "task_invitation",
      message: `New service provider application pending review: "${provider.companyName}"${provider.contactEmail ? ` (${provider.contactEmail})` : ""}.`,
      entityId: provider.id,
      entityType: "provider_application",
    })
  ));

  res.status(201).json(provider);
});

// GET /providers/me
router.get("/me", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "provider")) return;
  const provider = await getProviderForUser(req.user!.id);
  if (!provider) { res.status(404).json({ error: "Provider not found" }); return; }
  res.json(provider);
});

// PATCH /providers/me
router.patch("/me", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "provider")) return;
  const provider = await getProviderForUser(req.user!.id);
  if (!provider) { res.status(404).json({ error: "Provider not found" }); return; }
  const patch: Record<string, unknown> = {};
  for (const f of ["contactEmail", "description", "operatingModes"]) {
    if (req.body[f] !== undefined) patch[f] = req.body[f];
  }
  const [updated] = await db.update(providersTable).set(patch).where(eq(providersTable.id, provider.id)).returning();
  res.json(updated);
});

// GET /providers/me/dashboard/humanitarian
router.get("/me/dashboard/humanitarian", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "provider")) return;
  const provider = await getProviderForUser(req.user!.id);
  if (!provider) { res.status(404).json({ error: "Provider not found" }); return; }

  const [tasks, drivers] = await Promise.all([
    db.select().from(providerNgoTasksTable).where(eq(providerNgoTasksTable.providerId, provider.id)),
    db.select().from(driversTable).where(eq(driversTable.providerId, provider.id)),
  ]);

  res.json({
    taskStats: {
      total: tasks.length,
      pending: tasks.filter(t => t.status === "pending").length,
      inProgress: tasks.filter(t => t.status === "in_progress").length,
      delivered: tasks.filter(t => t.status === "delivered").length,
    },
    driverStats: {
      total: drivers.length,
      active: drivers.filter(d => d.status === "active").length,
      idle: drivers.filter(d => d.status === "active").length,
    },
    zoneStats: { covered: 0, highPriority: 0 },
  });
});

// GET /providers/me/dashboard/commercial
router.get("/me/dashboard/commercial", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "provider")) return;
  const provider = await getProviderForUser(req.user!.id);
  if (!provider) { res.status(404).json({ error: "Provider not found" }); return; }

  const [orders, subscriptions] = await Promise.all([
    db.select().from(deliveryOrdersTable).where(eq(deliveryOrdersTable.providerId, provider.id)),
    db.select().from(subscriptionsTable).where(and(eq(subscriptionsTable.providerId, provider.id), eq(subscriptionsTable.status, "active"))),
  ]);

  const revenue = orders.filter(o => o.status === "delivered").reduce((s, o) => s + Number(o.totalAmount ?? 0), 0);
  res.json({
    revenueTotal: revenue,
    platformFeeTotal: revenue * 0.05,
    pendingDisbursement: revenue * 0.95,
    activeSubscriptions: subscriptions.length,
    ordersThisMonth: orders.length,
    topSubscriptionPlans: [],
  });
});

// GET /providers/me/ngo-tasks
router.get("/me/ngo-tasks", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "provider")) return;
  const provider = await getProviderForUser(req.user!.id);
  if (!provider) { res.status(404).json({ error: "Provider not found" }); return; }
  let tasks = await db.select({
    task: providerNgoTasksTable,
    distTask: distributionTasksTable,
    zone: zonesTable,
  }).from(providerNgoTasksTable)
    .leftJoin(distributionTasksTable, eq(providerNgoTasksTable.distributionTaskId, distributionTasksTable.id))
    .leftJoin(zonesTable, eq(distributionTasksTable.zoneId, zonesTable.id))
    .where(eq(providerNgoTasksTable.providerId, provider.id))
    .orderBy(desc(providerNgoTasksTable.createdAt));

  if (req.query.status) tasks = tasks.filter(t => t.task.status === req.query.status);

  res.json(tasks.map(({ task, distTask, zone }) => ({
    id: task.id,
    distributionTaskId: task.distributionTaskId,
    providerId: task.providerId,
    zoneId: distTask?.zoneId ?? null,
    zoneName: zone?.name ?? null,
    quantityLiters: distTask?.quantityLiters ? Number(distTask.quantityLiters) : null,
    scheduledAt: distTask?.scheduledAt?.toISOString() ?? null,
    status: task.status,
    assignedDriverId: task.assignedDriverId ?? null,
    createdAt: task.createdAt.toISOString(),
  })));
});

// PATCH /providers/me/ngo-tasks/:taskId/acknowledge
router.patch("/me/ngo-tasks/:taskId/acknowledge", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "provider")) return;
  const provider = await getProviderForUser(req.user!.id);
  if (!provider) { res.status(404).json({ error: "Provider not found" }); return; }
  const [task] = await db.update(providerNgoTasksTable).set({ status: "acknowledged" })
    .where(and(eq(providerNgoTasksTable.id, (req.params.taskId as string)), eq(providerNgoTasksTable.providerId, provider.id)))
    .returning();
  if (!task) { res.status(404).json({ error: "Task not found" }); return; }
  res.json({ id: task.id, distributionTaskId: task.distributionTaskId, providerId: task.providerId, zoneId: null, zoneName: null, quantityLiters: null, scheduledAt: null, status: task.status, assignedDriverId: task.assignedDriverId ?? null, createdAt: task.createdAt.toISOString() });
});

// POST /providers/me/ngo-tasks/:taskId/assign-driver
router.post("/me/ngo-tasks/:taskId/assign-driver", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "provider")) return;
  const provider = await getProviderForUser(req.user!.id);
  if (!provider) { res.status(404).json({ error: "Provider not found" }); return; }
  const { driverId } = req.body;
  const [task] = await db.update(providerNgoTasksTable).set({ assignedDriverId: driverId, status: "in_progress" })
    .where(and(eq(providerNgoTasksTable.id, (req.params.taskId as string)), eq(providerNgoTasksTable.providerId, provider.id)))
    .returning();
  if (!task) { res.status(404).json({ error: "Task not found" }); return; }

  // Create driver task
  await db.insert(driverTasksTable).values({
    driverId,
    providerNgoTaskId: task.id,
    taskType: "humanitarian",
    providerId: provider.id,
  });

  res.json({ id: task.id, distributionTaskId: task.distributionTaskId, providerId: task.providerId, zoneId: null, zoneName: null, quantityLiters: null, scheduledAt: null, status: task.status, assignedDriverId: task.assignedDriverId ?? null, createdAt: task.createdAt.toISOString() });
});

// POST /providers/me/ngo-tasks/:taskId/invite-driver
router.post("/me/ngo-tasks/:taskId/invite-driver", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "provider")) return;
  const provider = await getProviderForUser(req.user!.id);
  if (!provider) { res.status(404).json({ error: "Provider not found" }); return; }

  // Verify this provider owns the NGO task
  const [ownedTask] = await db.select().from(providerNgoTasksTable)
    .where(and(eq(providerNgoTasksTable.id, (req.params.taskId as string)), eq(providerNgoTasksTable.providerId, provider.id)));
  if (!ownedTask) { res.status(403).json({ error: "Forbidden" }); return; }

  const { driverIdentifier } = req.body;
  const [invitation] = await db.insert(driverInvitationsTable).values({
    taskId: (req.params.taskId as string),
    driverIdentifier,
    status: "pending",
  }).returning();
  res.json({
    id: invitation.id,
    taskId: invitation.taskId,
    driverIdentifier: invitation.driverIdentifier,
    driverId: invitation.driverId ?? null,
    status: invitation.status,
    createdAt: invitation.createdAt.toISOString(),
  });
});

// GET /providers/me/orders
router.get("/me/orders", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "provider")) return;
  const provider = await getProviderForUser(req.user!.id);
  if (!provider) { res.status(404).json({ error: "Provider not found" }); return; }
  let orders = await db.select().from(deliveryOrdersTable).where(eq(deliveryOrdersTable.providerId, provider.id)).orderBy(desc(deliveryOrdersTable.createdAt));
  if (req.query.status) orders = orders.filter(o => o.status === req.query.status);
  res.json(orders.map(o => ({
    ...o,
    quantityLiters: o.quantityLiters ? Number(o.quantityLiters) : null,
    totalAmount: o.totalAmount ? Number(o.totalAmount) : null,
    providerName: provider.companyName,
  })));
});

// POST /providers/me/orders/:orderId/dispatch
router.post("/me/orders/:orderId/dispatch", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "provider")) return;
  const provider = await getProviderForUser(req.user!.id);
  if (!provider) { res.status(404).json({ error: "Provider not found" }); return; }
  const { driverId } = req.body;

  // Create driver task for this order
  const [order] = await db.select().from(deliveryOrdersTable).where(eq(deliveryOrdersTable.id, (req.params.orderId as string)));
  if (!order) { res.status(404).json({ error: "Order not found" }); return; }
  if (order.providerId !== provider.id) { res.status(403).json({ error: "Forbidden" }); return; }

  const [driverTask] = await db.insert(driverTasksTable).values({
    driverId,
    taskType: "commercial",
    providerId: provider.id,
    orderId: order.id,
    quantityLiters: order.quantityLiters,
  }).returning();

  const [updated] = await db.update(deliveryOrdersTable).set({ status: "dispatched", taskId: driverTask.id })
    .where(eq(deliveryOrdersTable.id, (req.params.orderId as string))).returning();
  res.json({ ...updated, quantityLiters: updated.quantityLiters ? Number(updated.quantityLiters) : null, totalAmount: updated.totalAmount ? Number(updated.totalAmount) : null, providerName: provider.companyName });
});

// GET /providers/me/subscriptions
router.get("/me/subscriptions", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "provider")) return;
  const provider = await getProviderForUser(req.user!.id);
  if (!provider) { res.status(404).json({ error: "Provider not found" }); return; }
  const subs = await db.select().from(subscriptionsTable).where(eq(subscriptionsTable.providerId, provider.id));
  res.json(subs.map(s => ({
    ...s,
    pricePerDelivery: s.pricePerDelivery ? Number(s.pricePerDelivery) : null,
    providerName: provider.companyName,
  })));
});

// GET /providers/me/drivers
router.get("/me/drivers", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "provider")) return;
  const provider = await getProviderForUser(req.user!.id);
  if (!provider) { res.status(404).json({ error: "Provider not found" }); return; }
  let drivers = await db.select().from(driversTable).where(eq(driversTable.providerId, provider.id));
  if (req.query.status) drivers = drivers.filter(d => d.status === req.query.status);
  res.json(drivers.map(d => ({
    id: d.id,
    userId: d.userId,
    driverType: d.driverType,
    status: d.status,
    phone: d.phone ?? null,
    vehicleType: d.vehicleType ?? null,
    activeTaskId: null,
    firstName: null,
    lastName: null,
  })));
});

// POST /providers/me/drivers/:driverId/approve
router.post("/me/drivers/:driverId/approve", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "provider")) return;
  const provider = await getProviderForUser(req.user!.id);
  if (!provider) { res.status(404).json({ error: "Provider not found" }); return; }
  const [driver] = await db.update(driversTable).set({ status: "active" })
    .where(and(eq(driversTable.id, (req.params.driverId as string)), eq(driversTable.providerId, provider.id))).returning();
  if (!driver) { res.status(404).json({ error: "Driver not found" }); return; }
  await db.insert(userRolesTable).values({ userId: driver.userId, role: "driver", status: "approved", profileId: driver.id })
    .onConflictDoUpdate({ target: userRolesTable.userId, set: { role: "driver", status: "approved", profileId: driver.id, updatedAt: new Date() } });
  res.json({ id: driver.id, userId: driver.userId, driverType: driver.driverType, status: driver.status, phone: driver.phone ?? null, vehicleType: driver.vehicleType ?? null, activeTaskId: null, firstName: null, lastName: null });
});

// POST /providers/me/drivers/:driverId/reject
router.post("/me/drivers/:driverId/reject", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "provider")) return;
  const provider = await getProviderForUser(req.user!.id);
  if (!provider) { res.status(404).json({ error: "Provider not found" }); return; }
  const [driver] = await db.update(driversTable).set({ status: "rejected" })
    .where(and(eq(driversTable.id, (req.params.driverId as string)), eq(driversTable.providerId, provider.id))).returning();
  if (!driver) { res.status(404).json({ error: "Driver not found" }); return; }
  res.json({ id: driver.id, userId: driver.userId, driverType: driver.driverType, status: driver.status, phone: driver.phone ?? null, vehicleType: driver.vehicleType ?? null, activeTaskId: null, firstName: null, lastName: null });
});

// GET /providers/me/map
router.get("/me/map", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "provider")) return;
  const provider = await getProviderForUser(req.user!.id);
  if (!provider) { res.status(404).json({ error: "Provider not found" }); return; }

  const drivers = await db.select().from(driversTable).where(eq(driversTable.providerId, provider.id));
  const zones = await db.select().from(zonesTable);

  res.json({
    drivers: drivers.map(d => ({
      driverId: d.id,
      driverName: `Driver ${d.id.slice(0, 8)}`,
      lat: 31.5 + Math.random() * 0.1,
      lng: 34.4 + Math.random() * 0.1,
      taskId: null,
      taskStatus: null,
      updatedAt: new Date().toISOString(),
    })),
    zones: zones.map(z => ({
      zoneId: z.id,
      zoneName: z.name,
      priorityScore: z.signalCount * 5,
      signalCount: z.signalCount,
      boundary: z.boundary ?? null,
    })),
    proofs: [],
  });
});

export default router;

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
  deliveryProofsTable,
  usersTable,
} from "@workspace/db";
import { eq, and, desc, inArray, or, isNull } from "drizzle-orm";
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

  // Compute zoneStats: find zones covered by this provider's tasks
  let zonesCovered = 0;
  let highPriorityZones = 0;
  if (tasks.length > 0) {
    const distTaskIds = tasks.map(t => t.distributionTaskId).filter(Boolean) as string[];
    if (distTaskIds.length > 0) {
      const distTasks = await db.select({ zoneId: distributionTasksTable.zoneId })
        .from(distributionTasksTable)
        .where(inArray(distributionTasksTable.id, distTaskIds));
      const zoneIds = [...new Set(distTasks.map(t => t.zoneId))];
      zonesCovered = zoneIds.length;
      if (zoneIds.length > 0) {
        const zones = await db.select().from(zonesTable).where(inArray(zonesTable.id, zoneIds));
        highPriorityZones = zones.filter(z => (z.signalCount ?? 0) * 5 >= 50).length;
      }
    }
  }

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
      idle: drivers.filter(d => d.status !== "active").length,
    },
    zoneStats: { covered: zonesCovered, highPriority: highPriorityZones },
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

  // Compute top subscription plans
  const planCounts: Record<string, number> = {};
  subscriptions.forEach(s => {
    planCounts[s.planName] = (planCounts[s.planName] ?? 0) + 1;
  });
  const topSubscriptionPlans = Object.entries(planCounts)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5)
    .map(([planName, subscriberCount]) => ({ planName, subscriberCount }));

  res.json({
    revenueTotal: revenue,
    platformFeeTotal: revenue * 0.05,
    pendingDisbursement: revenue * 0.95,
    activeSubscriptions: subscriptions.length,
    ordersThisMonth: orders.length,
    topSubscriptionPlans,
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

  // Verify driverId belongs to this provider's roster
  const [ownedDriver] = await db.select({ id: driversTable.id, userId: driversTable.userId })
    .from(driversTable)
    .where(and(eq(driversTable.id, driverId), eq(driversTable.providerId, provider.id)));
  if (!ownedDriver) { res.status(403).json({ error: "Driver does not belong to this provider" }); return; }

  const [task] = await db.update(providerNgoTasksTable).set({ assignedDriverId: driverId, status: "in_progress" })
    .where(and(eq(providerNgoTasksTable.id, (req.params.taskId as string)), eq(providerNgoTasksTable.providerId, provider.id)))
    .returning();
  if (!task) { res.status(404).json({ error: "Task not found" }); return; }

  await db.insert(driverTasksTable).values({
    driverId,
    providerNgoTaskId: task.id,
    taskType: "humanitarian",
    providerId: provider.id,
  });

  // Notify the assigned driver
  const [driver] = await db.select({ userId: driversTable.userId })
    .from(driversTable).where(eq(driversTable.id, driverId));
  if (driver) {
    await createNotification({
      userId: driver.userId,
      type: "task_assigned",
      message: `You have been assigned a new humanitarian delivery task by ${provider.companyName}.`,
      entityId: task.id,
      entityType: "provider_ngo_task",
    });
  }

  res.json({ id: task.id, distributionTaskId: task.distributionTaskId, providerId: task.providerId, zoneId: null, zoneName: null, quantityLiters: null, scheduledAt: null, status: task.status, assignedDriverId: task.assignedDriverId ?? null, createdAt: task.createdAt.toISOString() });
});

// POST /providers/me/ngo-tasks/:taskId/invite-driver
router.post("/me/ngo-tasks/:taskId/invite-driver", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "provider")) return;
  const provider = await getProviderForUser(req.user!.id);
  if (!provider) { res.status(404).json({ error: "Provider not found" }); return; }

  const [ownedTask] = await db.select().from(providerNgoTasksTable)
    .where(and(eq(providerNgoTasksTable.id, (req.params.taskId as string)), eq(providerNgoTasksTable.providerId, provider.id)));
  if (!ownedTask) { res.status(403).json({ error: "Forbidden" }); return; }

  const { driverIdentifier } = req.body;
  if (!driverIdentifier || typeof driverIdentifier !== "string" || driverIdentifier.trim() === "") {
    res.status(400).json({ error: "driverIdentifier is required" }); return;
  }

  // Resolve identifier: match by driver ID or phone, restricted to independent unaffiliated drivers only
  // (driverType = 'independent' AND providerId IS NULL) to prevent cross-tenant invitations.
  const normalizedPhone = driverIdentifier.replace(/\D/g, "");
  const idOrPhoneCondition = or(
    eq(driversTable.id, driverIdentifier),
    eq(driversTable.phone, driverIdentifier),
    normalizedPhone.length >= 7 ? eq(driversTable.phone, normalizedPhone) : eq(driversTable.id, driverIdentifier),
  );
  const [matchedDriver] = await db.select({ id: driversTable.id, userId: driversTable.userId })
    .from(driversTable)
    .where(and(
      idOrPhoneCondition,
      eq(driversTable.driverType, "independent"),
      isNull(driversTable.providerId),
    ))
    .limit(1);

  const [invitation] = await db.insert(driverInvitationsTable).values({
    taskId: (req.params.taskId as string),
    driverIdentifier,
    driverId: matchedDriver?.id ?? null,
    status: "pending",
  }).returning();

  // If the identifier resolved to a known in-app driver, create an actionable driverTask
  // with status "invitation_pending" so the driver can accept or decline from their portal.
  if (matchedDriver) {
    const [inviteTask] = await db.insert(driverTasksTable).values({
      driverId: matchedDriver.id,
      providerNgoTaskId: ownedTask.id,
      taskType: "humanitarian",
      providerId: provider.id,
      status: "invitation_pending",
    }).returning();

    await createNotification({
      userId: matchedDriver.userId,
      type: "task_invitation",
      message: `${provider.companyName} has invited you to take on a delivery task. Task ID: ${inviteTask.id.slice(0, 8)}.`,
      entityId: inviteTask.id,
      entityType: "driver_task",
    });
  }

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

  const [order] = await db.select().from(deliveryOrdersTable).where(eq(deliveryOrdersTable.id, (req.params.orderId as string)));
  if (!order) { res.status(404).json({ error: "Order not found" }); return; }
  if (order.providerId !== provider.id) { res.status(403).json({ error: "Forbidden" }); return; }

  // Verify driverId belongs to this provider's roster
  const [ownedDispatchDriver] = await db.select({ id: driversTable.id, userId: driversTable.userId })
    .from(driversTable)
    .where(and(eq(driversTable.id, driverId), eq(driversTable.providerId, provider.id)));
  if (!ownedDispatchDriver) { res.status(403).json({ error: "Driver does not belong to this provider" }); return; }

  const [driverTask] = await db.insert(driverTasksTable).values({
    driverId,
    taskType: "commercial",
    providerId: provider.id,
    orderId: order.id,
    quantityLiters: order.quantityLiters,
  }).returning();

  const [updated] = await db.update(deliveryOrdersTable).set({ status: "dispatched", taskId: driverTask.id })
    .where(eq(deliveryOrdersTable.id, (req.params.orderId as string))).returning();

  // Notify the assigned driver
  const [driver] = await db.select({ userId: driversTable.userId })
    .from(driversTable).where(eq(driversTable.id, driverId));
  if (driver) {
    await createNotification({
      userId: driver.userId,
      type: "task_assigned",
      message: `You have been dispatched for a commercial delivery order by ${provider.companyName}.`,
      entityId: driverTask.id,
      entityType: "driver_task",
    });
  }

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

  let rows = await db.select({
    driver: driversTable,
    user: usersTable,
  }).from(driversTable)
    .leftJoin(usersTable, eq(driversTable.userId, usersTable.id))
    .where(eq(driversTable.providerId, provider.id));

  if (req.query.status) rows = rows.filter(r => r.driver.status === req.query.status);

  res.json(rows.map(({ driver, user }) => ({
    id: driver.id,
    userId: driver.userId,
    driverType: driver.driverType,
    status: driver.status,
    phone: driver.phone ?? null,
    vehicleType: driver.vehicleType ?? null,
    activeTaskId: null,
    firstName: user?.firstName ?? null,
    lastName: user?.lastName ?? null,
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

  // Notify the driver their application was approved
  await createNotification({
    userId: driver.userId,
    type: "application_approved",
    message: `Your driver application has been approved by ${provider.companyName}. You can now accept delivery tasks.`,
    entityId: driver.id,
    entityType: "driver",
  });

  const [user] = await db.select({ firstName: usersTable.firstName, lastName: usersTable.lastName })
    .from(usersTable).where(eq(usersTable.id, driver.userId));
  res.json({ id: driver.id, userId: driver.userId, driverType: driver.driverType, status: driver.status, phone: driver.phone ?? null, vehicleType: driver.vehicleType ?? null, activeTaskId: null, firstName: user?.firstName ?? null, lastName: user?.lastName ?? null });
});

// POST /providers/me/drivers/:driverId/reject
router.post("/me/drivers/:driverId/reject", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "provider")) return;
  const provider = await getProviderForUser(req.user!.id);
  if (!provider) { res.status(404).json({ error: "Provider not found" }); return; }
  const [driver] = await db.update(driversTable).set({ status: "rejected" })
    .where(and(eq(driversTable.id, (req.params.driverId as string)), eq(driversTable.providerId, provider.id))).returning();
  if (!driver) { res.status(404).json({ error: "Driver not found" }); return; }

  // Notify the driver their application was rejected
  await createNotification({
    userId: driver.userId,
    type: "application_rejected",
    message: `Your driver application with ${provider.companyName} was not approved at this time.`,
    entityId: driver.id,
    entityType: "driver",
  });

  const [user] = await db.select({ firstName: usersTable.firstName, lastName: usersTable.lastName })
    .from(usersTable).where(eq(usersTable.id, driver.userId));
  res.json({ id: driver.id, userId: driver.userId, driverType: driver.driverType, status: driver.status, phone: driver.phone ?? null, vehicleType: driver.vehicleType ?? null, activeTaskId: null, firstName: user?.firstName ?? null, lastName: user?.lastName ?? null });
});

// GET /providers/me/map
router.get("/me/map", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "provider")) return;
  const provider = await getProviderForUser(req.user!.id);
  if (!provider) { res.status(404).json({ error: "Provider not found" }); return; }

  const [drivers, zones] = await Promise.all([
    db.select({ driver: driversTable, user: usersTable })
      .from(driversTable)
      .leftJoin(usersTable, eq(driversTable.userId, usersTable.id))
      .where(eq(driversTable.providerId, provider.id)),
    db.select().from(zonesTable),
  ]);

  // Get latest GPS position per driver
  const driverIds = drivers.map(r => r.driver.id);
  let gpsMap = new Map<string, { lat: string; lng: string; taskId: string | null; recordedAt: Date }>();
  if (driverIds.length > 0) {
    const positions = await db.select()
      .from(gpsPositionsTable)
      .where(inArray(gpsPositionsTable.driverId, driverIds))
      .orderBy(desc(gpsPositionsTable.recordedAt));
    for (const pos of positions) {
      if (!gpsMap.has(pos.driverId)) {
        gpsMap.set(pos.driverId, { lat: pos.lat, lng: pos.lng, taskId: pos.taskId ?? null, recordedAt: pos.recordedAt });
      }
    }
  }

  // Only include drivers that have a known GPS position (lat/lng are required non-nullable in the schema)
  const driversWithGps = drivers.flatMap(({ driver, user }) => {
    const gps = gpsMap.get(driver.id);
    if (!gps) return [];
    const name = user?.firstName ? `${user.firstName} ${user.lastName ?? ""}`.trim() : `Driver ${driver.id.slice(0, 8)}`;
    return [{
      driverId: driver.id,
      driverName: name,
      lat: Number(gps.lat),
      lng: Number(gps.lng),
      taskId: gps.taskId ?? null,
      taskStatus: null,
      updatedAt: gps.recordedAt.toISOString(),
    }];
  });

  // Fetch real delivery proofs for tasks belonging to this provider
  let proofs: { proofId: string; taskId: string; photoUrl: string; submittedAt: string }[] = [];
  if (driverIds.length > 0) {
    const providerTasks = await db.select({ id: driverTasksTable.id })
      .from(driverTasksTable)
      .where(and(eq(driverTasksTable.providerId, provider.id), inArray(driverTasksTable.driverId, driverIds)));
    const taskIds = providerTasks.map(t => t.id);
    if (taskIds.length > 0) {
      const rawProofs = await db.select().from(deliveryProofsTable)
        .where(inArray(deliveryProofsTable.taskId, taskIds))
        .orderBy(desc(deliveryProofsTable.submittedAt));
      proofs = rawProofs.map(p => ({
        proofId: p.id,
        taskId: p.taskId,
        photoUrl: p.photoUrl,
        submittedAt: p.submittedAt.toISOString(),
      }));
    }
  }

  res.json({
    drivers: driversWithGps,
    zones: zones.map(z => ({
      zoneId: z.id,
      zoneName: z.name,
      priorityScore: (z.signalCount ?? 0) * 5,
      signalCount: z.signalCount ?? 0,
      boundary: z.boundary ?? null,
    })),
    proofs,
  });
});

export default router;

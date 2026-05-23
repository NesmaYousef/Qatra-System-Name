import { Router, type Request, type Response } from "express";
import { db } from "@workspace/db";
import {
  ngosTable,
  zonesTable,
  distributionTasksTable,
  providerNgoTasksTable,
  providersTable,
  driverTasksTable,
  driversTable,
  usersTable,
  userRolesTable,
} from "@workspace/db";
import { eq, and, desc, sql, inArray, isNotNull, asc } from "drizzle-orm";
import { guardRole } from "../middlewares/requireRole";
import { writeAuditLog, createNotification } from "../lib/events";

const router = Router();

async function getNgoForUser(userId: string) {
  const [ngo] = await db.select().from(ngosTable).where(eq(ngosTable.userId, userId));
  return ngo ?? null;
}

function computePriorityScore(signalCount: number, daysSinceDelivery: number | null, population: number | null): number {
  const signals = Math.min(signalCount / 20, 1) * 0.5;
  const days = Math.min((daysSinceDelivery ?? 0) / 7, 1) * 0.3;
  const pop = Math.min((population ?? 0) / 10000, 1) * 0.2;
  return Math.round((signals + days + pop) * 100);
}

// POST /ngos/apply
router.post("/apply", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Not authenticated" }); return; }
  const { orgName, contactEmail, country, description } = req.body;
  if (!orgName) { res.status(400).json({ error: "orgName required" }); return; }

  const [ngo] = await db.insert(ngosTable).values({
    userId: req.user!.id,
    orgName,
    contactEmail: contactEmail ?? null,
    country: country ?? null,
    description: description ?? null,
    status: "pending",
  }).returning();

  await db.insert(userRolesTable).values({ userId: req.user!.id, role: "ngo", status: "pending", profileId: ngo.id })
    .onConflictDoUpdate({ target: userRolesTable.userId, set: { role: "ngo", status: "pending", profileId: ngo.id, updatedAt: new Date() } });

  // Notify all platform admins about the new application
  const adminRoles = await db.select({ userId: userRolesTable.userId })
    .from(userRolesTable)
    .where(and(eq(userRolesTable.role, "admin"), eq(userRolesTable.status, "approved")));

  await Promise.all(adminRoles.map(a =>
    createNotification({
      userId: a.userId,
      type: "task_invitation",
      message: `New NGO application pending review: "${ngo.orgName}"${ngo.contactEmail ? ` (${ngo.contactEmail})` : ""}.`,
      entityId: ngo.id,
      entityType: "ngo_application",
    })
  ));

  res.status(201).json(ngo);
});

// GET /ngos/me
router.get("/me", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "ngo")) return;
  const ngo = await getNgoForUser(req.user!.id);
  if (!ngo) { res.status(404).json({ error: "NGO not found" }); return; }
  res.json(ngo);
});

// GET /ngos/me/dashboard
router.get("/me/dashboard", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "ngo")) return;
  const ngo = await getNgoForUser(req.user!.id);
  if (!ngo) { res.status(404).json({ error: "NGO not found" }); return; }

  const [zones, tasks] = await Promise.all([
    db.select().from(zonesTable).where(eq(zonesTable.ngoId, ngo.id)),
    db.select().from(distributionTasksTable).where(eq(distributionTasksTable.ngoId, ngo.id)),
  ]);

  // Compute nextScheduledAt per zone from pending tasks
  const zoneIds = zones.map(z => z.id);
  const upcomingTasks = zoneIds.length
    ? await db.select({ zoneId: distributionTasksTable.zoneId, scheduledAt: distributionTasksTable.scheduledAt })
        .from(distributionTasksTable)
        .where(and(eq(distributionTasksTable.ngoId, ngo.id), eq(distributionTasksTable.status, "pending"), inArray(distributionTasksTable.zoneId, zoneIds)))
        .orderBy(asc(distributionTasksTable.scheduledAt))
    : [];

  const nextScheduledByZone: Record<string, string> = {};
  for (const t of upcomingTasks) {
    if (!nextScheduledByZone[t.zoneId]) {
      nextScheduledByZone[t.zoneId] = t.scheduledAt.toISOString();
    }
  }

  // Compute real topProviders from driver tasks in this NGO's zones
  const topProviders = zoneIds.length
    ? await db.select({
        providerId: driverTasksTable.providerId,
        companyName: providersTable.companyName,
        total: sql<number>`count(*)::int`,
        delivered: sql<number>`count(*) filter (where ${driverTasksTable.status} = 'delivered')::int`,
        onTime: sql<number>`count(*) filter (where ${driverTasksTable.status} = 'delivered' and ${driverTasksTable.deliveredAt} is not null and ${driverTasksTable.scheduledAt} is not null and ${driverTasksTable.deliveredAt} <= ${driverTasksTable.scheduledAt})::int`,
        zonesServed: sql<number>`count(distinct ${driverTasksTable.zoneId})::int`,
      }).from(driverTasksTable)
        .leftJoin(providersTable, eq(driverTasksTable.providerId, providersTable.id))
        .where(and(isNotNull(driverTasksTable.providerId), inArray(driverTasksTable.zoneId, zoneIds)))
        .groupBy(driverTasksTable.providerId, providersTable.companyName)
        .orderBy(desc(sql`count(*) filter (where ${driverTasksTable.status} = 'delivered')`))
        .limit(5)
    : [];

  const zonePriorities = zones.map(z => {
    const days = z.lastDeliveryAt
      ? Math.floor((Date.now() - new Date(z.lastDeliveryAt).getTime()) / 86400000)
      : null;
    return {
      zoneId: z.id,
      zoneName: z.name,
      priorityScore: computePriorityScore(z.signalCount, days, z.populationEstimate),
      signalCount: z.signalCount,
      daysSinceLastDelivery: days,
      lastDeliveryAt: z.lastDeliveryAt?.toISOString() ?? null,
      nextScheduledAt: nextScheduledByZone[z.id] ?? null,
    };
  });

  const pending = tasks.filter(t => t.status === "pending").length;
  const inProgress = tasks.filter(t => t.status === "in_progress").length;
  const delivered = tasks.filter(t => t.status === "delivered").length;

  res.json({
    zones: zonePriorities,
    taskStats: { total: tasks.length, pending, inProgress, delivered },
    topProviders: topProviders.map(p => ({
      providerId: p.providerId ?? "",
      companyName: p.companyName ?? "Unknown",
      completionRate: p.total > 0 ? p.delivered / p.total : 0,
      onTimeRate: p.delivered > 0 ? p.onTime / p.delivered : 0,
      deliveriesCompleted: p.delivered,
      zonesServed: p.zonesServed,
    })),
  });
});

// GET /ngos/me/zones
router.get("/me/zones", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "ngo")) return;
  const ngo = await getNgoForUser(req.user!.id);
  if (!ngo) { res.status(404).json({ error: "NGO not found" }); return; }
  const zones = await db.select().from(zonesTable).where(eq(zonesTable.ngoId, ngo.id));
  res.json(zones);
});

// POST /ngos/me/zones
router.post("/me/zones", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "ngo")) return;
  const ngo = await getNgoForUser(req.user!.id);
  if (!ngo) { res.status(404).json({ error: "NGO not found" }); return; }
  const { name, description, boundary, populationEstimate } = req.body;
  if (!name) { res.status(400).json({ error: "name required" }); return; }
  const [zone] = await db.insert(zonesTable).values({
    ngoId: ngo.id,
    name,
    description: description ?? null,
    boundary: boundary ?? null,
    populationEstimate: populationEstimate ?? null,
  }).returning();

  await writeAuditLog({
    actorId: req.user!.id,
    actorRole: "ngo",
    action: "create_zone",
    entityType: "zone",
    entityId: zone.id,
    metadata: { name },
  });

  res.status(201).json(zone);
});

// GET /ngos/me/zones/:id
router.get("/me/zones/:id", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "ngo")) return;
  const ngo = await getNgoForUser(req.user!.id);
  if (!ngo) { res.status(404).json({ error: "NGO not found" }); return; }
  const [zone] = await db.select().from(zonesTable).where(and(eq(zonesTable.id, (req.params.id as string)), eq(zonesTable.ngoId, ngo.id)));
  if (!zone) { res.status(404).json({ error: "Zone not found" }); return; }
  res.json(zone);
});

// PATCH /ngos/me/zones/:id
router.patch("/me/zones/:id", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "ngo")) return;
  const ngo = await getNgoForUser(req.user!.id);
  if (!ngo) { res.status(404).json({ error: "NGO not found" }); return; }
  const patch: Record<string, unknown> = {};
  for (const f of ["name", "description", "boundary", "populationEstimate", "status"]) {
    if (req.body[f] !== undefined) patch[f] = req.body[f];
  }
  const [zone] = await db.update(zonesTable).set(patch).where(and(eq(zonesTable.id, (req.params.id as string)), eq(zonesTable.ngoId, ngo.id))).returning();
  if (!zone) { res.status(404).json({ error: "Zone not found" }); return; }
  res.json(zone);
});

// DELETE /ngos/me/zones/:id
router.delete("/me/zones/:id", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "ngo")) return;
  const ngo = await getNgoForUser(req.user!.id);
  if (!ngo) { res.status(404).json({ error: "NGO not found" }); return; }
  await db.delete(zonesTable).where(and(eq(zonesTable.id, (req.params.id as string)), eq(zonesTable.ngoId, ngo.id)));
  res.status(204).send();
});

// GET /ngos/me/distribution-tasks
router.get("/me/distribution-tasks", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "ngo")) return;
  const ngo = await getNgoForUser(req.user!.id);
  if (!ngo) { res.status(404).json({ error: "NGO not found" }); return; }

  let taskRows = await db.select({
    task: distributionTasksTable,
    zoneName: zonesTable.name,
  }).from(distributionTasksTable)
    .leftJoin(zonesTable, eq(distributionTasksTable.zoneId, zonesTable.id))
    .where(eq(distributionTasksTable.ngoId, ngo.id))
    .orderBy(desc(distributionTasksTable.createdAt));

  if (req.query.status) {
    taskRows = taskRows.filter(t => t.task.status === req.query.status);
  }
  if (req.query.zoneId) {
    taskRows = taskRows.filter(t => t.task.zoneId === req.query.zoneId);
  }

  // Batch query real delivery counts per distribution task
  const taskIds = taskRows.map(r => r.task.id);
  const deliveryCounts = taskIds.length
    ? await db.select({
        distributionTaskId: providerNgoTasksTable.distributionTaskId,
        total: sql<number>`count(*)::int`,
        delivered: sql<number>`count(*) filter (where ${providerNgoTasksTable.status} = 'delivered')::int`,
      }).from(providerNgoTasksTable)
        .where(inArray(providerNgoTasksTable.distributionTaskId, taskIds))
        .groupBy(providerNgoTasksTable.distributionTaskId)
    : [];

  const countsByTaskId: Record<string, { total: number; delivered: number }> = {};
  for (const c of deliveryCounts) {
    countsByTaskId[c.distributionTaskId] = { total: c.total, delivered: c.delivered };
  }

  res.json(taskRows.map(({ task, zoneName }) => ({
    id: task.id,
    ngoId: task.ngoId,
    zoneId: task.zoneId,
    zoneName: zoneName ?? null,
    status: task.status,
    quantityLiters: Number(task.quantityLiters),
    scheduledAt: task.scheduledAt.toISOString(),
    assignedProviderIds: task.assignedProviderIds,
    createdAt: task.createdAt.toISOString(),
    deliveredCount: countsByTaskId[task.id]?.delivered ?? 0,
    totalCount: countsByTaskId[task.id]?.total ?? task.assignedProviderIds.length,
  })));
});

// POST /ngos/me/distribution-tasks
router.post("/me/distribution-tasks", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "ngo")) return;
  const ngo = await getNgoForUser(req.user!.id);
  if (!ngo) { res.status(404).json({ error: "NGO not found" }); return; }
  const { zoneId, quantityLiters, scheduledAt, assignedProviderIds, notes } = req.body;

  // Validate all assigned providers are approved
  if (assignedProviderIds?.length) {
    const approvedProviders = await db.select({ id: providersTable.id })
      .from(providersTable)
      .where(and(inArray(providersTable.id, assignedProviderIds), eq(providersTable.status, "approved")));
    if (approvedProviders.length !== assignedProviderIds.length) {
      res.status(400).json({ error: "All assigned providers must have approved status" });
      return;
    }
  }

  const [task] = await db.insert(distributionTasksTable).values({
    ngoId: ngo.id,
    zoneId,
    quantityLiters: String(quantityLiters),
    scheduledAt: new Date(scheduledAt),
    assignedProviderIds: assignedProviderIds ?? [],
    notes: notes ?? null,
  }).returning();

  // Create provider NGO tasks for each assigned provider
  if (assignedProviderIds?.length) {
    await Promise.all(assignedProviderIds.map((providerId: string) =>
      db.insert(providerNgoTasksTable).values({ distributionTaskId: task.id, providerId }).onConflictDoNothing()
    ));

    // Notify each assigned provider
    const providerUsers = await db.select({ userId: providersTable.userId, companyName: providersTable.companyName })
      .from(providersTable)
      .where(inArray(providersTable.id, assignedProviderIds));

    await Promise.all(providerUsers.map(p =>
      createNotification({
        userId: p.userId,
        type: "task_assigned",
        message: `A new distribution task has been assigned to ${p.companyName}. ${Number(quantityLiters).toLocaleString()} liters scheduled for ${new Date(scheduledAt).toLocaleDateString()}.`,
        entityId: task.id,
        entityType: "distribution_task",
      })
    ));
  }

  await writeAuditLog({
    actorId: req.user!.id,
    actorRole: "ngo",
    action: "create_distribution_task",
    entityType: "distribution_task",
    entityId: task.id,
    metadata: { zoneId, quantityLiters, providerCount: assignedProviderIds?.length ?? 0 },
  });

  const [zone] = zoneId ? await db.select().from(zonesTable).where(eq(zonesTable.id, zoneId)) : [null];

  res.status(201).json({
    id: task.id,
    ngoId: task.ngoId,
    zoneId: task.zoneId,
    zoneName: zone?.name ?? null,
    status: task.status,
    quantityLiters: Number(task.quantityLiters),
    scheduledAt: task.scheduledAt.toISOString(),
    assignedProviderIds: task.assignedProviderIds,
    createdAt: task.createdAt.toISOString(),
    deliveredCount: 0,
    totalCount: assignedProviderIds?.length ?? 0,
  });
});

// GET /ngos/me/distribution-tasks/:id
router.get("/me/distribution-tasks/:id", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "ngo")) return;
  const ngo = await getNgoForUser(req.user!.id);
  if (!ngo) { res.status(404).json({ error: "NGO not found" }); return; }

  const [row] = await db.select({ task: distributionTasksTable, zoneName: zonesTable.name })
    .from(distributionTasksTable)
    .leftJoin(zonesTable, eq(distributionTasksTable.zoneId, zonesTable.id))
    .where(and(eq(distributionTasksTable.id, (req.params.id as string)), eq(distributionTasksTable.ngoId, ngo.id)));
  if (!row) { res.status(404).json({ error: "Task not found" }); return; }

  // Fetch real deliveries via providerNgoTasks → driverTasks
  const deliveries = await db.select({
    dt: driverTasksTable,
    providerName: providersTable.companyName,
    driverFirstName: usersTable.firstName,
    driverLastName: usersTable.lastName,
    zoneId: zonesTable.id,
    zoneName: zonesTable.name,
  }).from(driverTasksTable)
    .innerJoin(providerNgoTasksTable, eq(driverTasksTable.providerNgoTaskId, providerNgoTasksTable.id))
    .leftJoin(providersTable, eq(driverTasksTable.providerId, providersTable.id))
    .leftJoin(driversTable, eq(driverTasksTable.driverId, driversTable.id))
    .leftJoin(usersTable, eq(driversTable.userId, usersTable.id))
    .leftJoin(zonesTable, eq(driverTasksTable.zoneId, zonesTable.id))
    .where(eq(providerNgoTasksTable.distributionTaskId, row.task.id));

  // Count delivered provider tasks
  const [counts] = await db.select({
    total: sql<number>`count(*)::int`,
    delivered: sql<number>`count(*) filter (where ${providerNgoTasksTable.status} = 'delivered')::int`,
  }).from(providerNgoTasksTable)
    .where(eq(providerNgoTasksTable.distributionTaskId, row.task.id));

  const deliverySummaries = deliveries.map(d => {
    const dStatus = d.dt.status === "delivered" ? "delivered" : d.dt.status === "in_progress" ? "in_progress" : "pending";
    return {
      id: d.dt.id,
      taskId: d.dt.id,
      chain: d.dt.taskType,
      status: dStatus,
      providerName: d.providerName ?? null,
      driverName: d.driverFirstName ? `${d.driverFirstName} ${d.driverLastName ?? ""}`.trim() : null,
      zoneId: d.zoneId ?? row.task.zoneId ?? null,
      zoneName: d.zoneName ?? row.zoneName ?? null,
      deliveredAt: d.dt.deliveredAt?.toISOString() ?? null,
    };
  });

  res.json({
    id: row.task.id,
    ngoId: row.task.ngoId,
    zoneId: row.task.zoneId,
    zoneName: row.zoneName ?? null,
    status: row.task.status,
    quantityLiters: Number(row.task.quantityLiters),
    scheduledAt: row.task.scheduledAt.toISOString(),
    assignedProviderIds: row.task.assignedProviderIds,
    createdAt: row.task.createdAt.toISOString(),
    deliveredCount: counts?.delivered ?? 0,
    totalCount: counts?.total ?? row.task.assignedProviderIds.length,
    deliveries: deliverySummaries,
  });
});

// PATCH /ngos/me/distribution-tasks/:id
router.patch("/me/distribution-tasks/:id", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "ngo")) return;
  const ngo = await getNgoForUser(req.user!.id);
  if (!ngo) { res.status(404).json({ error: "NGO not found" }); return; }
  const patch: Record<string, unknown> = {};
  if (req.body.quantityLiters !== undefined) patch.quantityLiters = String(req.body.quantityLiters);
  if (req.body.scheduledAt) patch.scheduledAt = new Date(req.body.scheduledAt);
  if (req.body.assignedProviderIds) patch.assignedProviderIds = req.body.assignedProviderIds;
  if (req.body.status) patch.status = req.body.status;
  if (req.body.notes !== undefined) patch.notes = req.body.notes;
  const [task] = await db.update(distributionTasksTable).set(patch).where(and(eq(distributionTasksTable.id, (req.params.id as string)), eq(distributionTasksTable.ngoId, ngo.id))).returning();
  if (!task) { res.status(404).json({ error: "Task not found" }); return; }

  // Emit delivery_complete notification to the NGO user when a task is marked delivered
  if (req.body.status === "delivered") {
    await createNotification({
      userId: req.user!.id,
      type: "delivery_complete",
      message: `Distribution task has been marked as delivered. Zone delivery confirmed.`,
      entityId: task.id,
      entityType: "distribution_task",
    });
  }

  res.json({
    id: task.id,
    ngoId: task.ngoId,
    zoneId: task.zoneId,
    zoneName: null,
    status: task.status,
    quantityLiters: Number(task.quantityLiters),
    scheduledAt: task.scheduledAt.toISOString(),
    assignedProviderIds: task.assignedProviderIds,
    createdAt: task.createdAt.toISOString(),
    deliveredCount: 0,
    totalCount: task.assignedProviderIds.length,
  });
});

// GET /ngos/me/providers
router.get("/me/providers", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "ngo")) return;
  const providers = await db.select().from(providersTable).where(eq(providersTable.status, "approved"));

  // Get active driver counts per provider
  const providerIds = providers.map(p => p.id);
  const driverCounts = providerIds.length
    ? await db.select({
        providerId: driversTable.providerId,
        activeCount: sql<number>`count(*)::int`,
      }).from(driversTable)
        .where(and(inArray(driversTable.providerId, providerIds), eq(driversTable.status, "active")))
        .groupBy(driversTable.providerId)
    : [];

  const driverCountMap: Record<string, number> = {};
  for (const d of driverCounts) {
    if (d.providerId) driverCountMap[d.providerId] = d.activeCount;
  }

  res.json(providers.map(p => ({
    id: p.id,
    companyName: p.companyName,
    status: p.status,
    operatingModes: p.operatingModes,
    activeDriverCount: driverCountMap[p.id] ?? 0,
    rating: null,
  })));
});

// GET /ngos/me/providers/:providerId/performance
router.get("/me/providers/:providerId/performance", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "ngo")) return;
  const [provider] = await db.select().from(providersTable).where(eq(providersTable.id, (req.params.providerId as string)));
  if (!provider) { res.status(404).json({ error: "Provider not found" }); return; }

  const [stats] = await db.select({
    total: sql<number>`count(*)::int`,
    delivered: sql<number>`count(*) filter (where ${driverTasksTable.status} = 'delivered')::int`,
    onTime: sql<number>`count(*) filter (where ${driverTasksTable.status} = 'delivered' and ${driverTasksTable.deliveredAt} is not null and ${driverTasksTable.scheduledAt} is not null and ${driverTasksTable.deliveredAt} <= ${driverTasksTable.scheduledAt})::int`,
    zonesServed: sql<number>`count(distinct ${driverTasksTable.zoneId})::int`,
  }).from(driverTasksTable)
    .where(eq(driverTasksTable.providerId, provider.id));

  const total = stats?.total ?? 0;
  const delivered = stats?.delivered ?? 0;
  const onTime = stats?.onTime ?? 0;
  const zonesServed = stats?.zonesServed ?? 0;
  const completionRate = total > 0 ? delivered / total : 0;
  const onTimeRate = delivered > 0 ? onTime / delivered : 0;

  // Emit performance_alert to the NGO user if completion rate is below 70% (min 5 tasks)
  if (total >= 5 && completionRate < 0.7) {
    await createNotification({
      userId: req.user!.id,
      type: "performance_alert",
      message: `Performance alert: ${provider.companyName} has a completion rate of ${Math.round(completionRate * 100)}%, which is below the 70% threshold.`,
      entityId: provider.id,
      entityType: "provider",
    });
  }

  res.json({
    providerId: provider.id,
    companyName: provider.companyName,
    completionRate,
    onTimeRate,
    deliveriesCompleted: delivered,
    zonesServed,
  });
});

export default router;

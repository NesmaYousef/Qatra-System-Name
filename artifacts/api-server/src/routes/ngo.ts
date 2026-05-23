import { Router, type Request, type Response } from "express";
import { db } from "@workspace/db";
import {
  ngosTable,
  zonesTable,
  distributionTasksTable,
  providerNgoTasksTable,
  providersTable,
  driverTasksTable,
  userRolesTable,
  signalsTable,
} from "@workspace/db";
import { eq, and, desc, sql, count } from "drizzle-orm";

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
    userId: req.user.id,
    orgName,
    contactEmail: contactEmail ?? null,
    country: country ?? null,
    description: description ?? null,
    status: "pending",
  }).returning();

  // Create pending role
  await db.insert(userRolesTable).values({ userId: req.user.id, role: "ngo", status: "pending", profileId: ngo.id }).onConflictDoNothing();

  res.status(201).json(ngo);
});

// GET /ngos/me
router.get("/me", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Not authenticated" }); return; }
  const ngo = await getNgoForUser(req.user.id);
  if (!ngo) { res.status(404).json({ error: "NGO not found" }); return; }
  res.json(ngo);
});

// GET /ngos/me/dashboard
router.get("/me/dashboard", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Not authenticated" }); return; }
  const ngo = await getNgoForUser(req.user.id);
  if (!ngo) { res.status(404).json({ error: "NGO not found" }); return; }

  const [zones, tasks] = await Promise.all([
    db.select().from(zonesTable).where(eq(zonesTable.ngoId, ngo.id)),
    db.select().from(distributionTasksTable).where(eq(distributionTasksTable.ngoId, ngo.id)),
  ]);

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
      nextScheduledAt: null,
    };
  });

  const pending = tasks.filter(t => t.status === "pending").length;
  const inProgress = tasks.filter(t => t.status === "in_progress").length;
  const delivered = tasks.filter(t => t.status === "delivered").length;

  res.json({
    zones: zonePriorities,
    taskStats: { total: tasks.length, pending, inProgress, delivered },
    topProviders: [],
  });
});

// GET /ngos/me/zones
router.get("/me/zones", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Not authenticated" }); return; }
  const ngo = await getNgoForUser(req.user.id);
  if (!ngo) { res.status(404).json({ error: "NGO not found" }); return; }
  const zones = await db.select().from(zonesTable).where(eq(zonesTable.ngoId, ngo.id));
  res.json(zones);
});

// POST /ngos/me/zones
router.post("/me/zones", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Not authenticated" }); return; }
  const ngo = await getNgoForUser(req.user.id);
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
  res.status(201).json(zone);
});

// GET /ngos/me/zones/:id
router.get("/me/zones/:id", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Not authenticated" }); return; }
  const ngo = await getNgoForUser(req.user.id);
  if (!ngo) { res.status(404).json({ error: "NGO not found" }); return; }
  const [zone] = await db.select().from(zonesTable).where(and(eq(zonesTable.id, req.params.id), eq(zonesTable.ngoId, ngo.id)));
  if (!zone) { res.status(404).json({ error: "Zone not found" }); return; }
  res.json(zone);
});

// PATCH /ngos/me/zones/:id
router.patch("/me/zones/:id", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Not authenticated" }); return; }
  const ngo = await getNgoForUser(req.user.id);
  if (!ngo) { res.status(404).json({ error: "NGO not found" }); return; }
  const patch: Record<string, unknown> = {};
  for (const f of ["name", "description", "boundary", "populationEstimate", "status"]) {
    if (req.body[f] !== undefined) patch[f] = req.body[f];
  }
  const [zone] = await db.update(zonesTable).set(patch).where(and(eq(zonesTable.id, req.params.id), eq(zonesTable.ngoId, ngo.id))).returning();
  if (!zone) { res.status(404).json({ error: "Zone not found" }); return; }
  res.json(zone);
});

// DELETE /ngos/me/zones/:id
router.delete("/me/zones/:id", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Not authenticated" }); return; }
  const ngo = await getNgoForUser(req.user.id);
  if (!ngo) { res.status(404).json({ error: "NGO not found" }); return; }
  await db.delete(zonesTable).where(and(eq(zonesTable.id, req.params.id), eq(zonesTable.ngoId, ngo.id)));
  res.status(204).send();
});

// GET /ngos/me/distribution-tasks
router.get("/me/distribution-tasks", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Not authenticated" }); return; }
  const ngo = await getNgoForUser(req.user.id);
  if (!ngo) { res.status(404).json({ error: "NGO not found" }); return; }

  let tasks = await db.select({
    task: distributionTasksTable,
    zoneName: zonesTable.name,
  }).from(distributionTasksTable)
    .leftJoin(zonesTable, eq(distributionTasksTable.zoneId, zonesTable.id))
    .where(eq(distributionTasksTable.ngoId, ngo.id))
    .orderBy(desc(distributionTasksTable.createdAt));

  if (req.query.status) {
    tasks = tasks.filter(t => t.task.status === req.query.status);
  }
  if (req.query.zoneId) {
    tasks = tasks.filter(t => t.task.zoneId === req.query.zoneId);
  }

  res.json(tasks.map(({ task, zoneName }) => ({
    ...task,
    zoneName: zoneName ?? null,
    quantityLiters: Number(task.quantityLiters),
    deliveredCount: 0,
    totalCount: task.assignedProviderIds.length,
  })));
});

// POST /ngos/me/distribution-tasks
router.post("/me/distribution-tasks", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Not authenticated" }); return; }
  const ngo = await getNgoForUser(req.user.id);
  if (!ngo) { res.status(404).json({ error: "NGO not found" }); return; }
  const { zoneId, quantityLiters, scheduledAt, assignedProviderIds, notes } = req.body;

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
  }

  res.status(201).json({ ...task, zoneName: null, quantityLiters: Number(task.quantityLiters), deliveredCount: 0, totalCount: assignedProviderIds?.length ?? 0 });
});

// GET /ngos/me/distribution-tasks/:id
router.get("/me/distribution-tasks/:id", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Not authenticated" }); return; }
  const ngo = await getNgoForUser(req.user.id);
  if (!ngo) { res.status(404).json({ error: "NGO not found" }); return; }
  const [row] = await db.select({ task: distributionTasksTable, zoneName: zonesTable.name })
    .from(distributionTasksTable)
    .leftJoin(zonesTable, eq(distributionTasksTable.zoneId, zonesTable.id))
    .where(and(eq(distributionTasksTable.id, req.params.id), eq(distributionTasksTable.ngoId, ngo.id)));
  if (!row) { res.status(404).json({ error: "Task not found" }); return; }
  res.json({
    ...row.task,
    zoneName: row.zoneName ?? null,
    quantityLiters: Number(row.task.quantityLiters),
    deliveredCount: 0,
    totalCount: row.task.assignedProviderIds.length,
    deliveries: [],
  });
});

// PATCH /ngos/me/distribution-tasks/:id
router.patch("/me/distribution-tasks/:id", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Not authenticated" }); return; }
  const ngo = await getNgoForUser(req.user.id);
  if (!ngo) { res.status(404).json({ error: "NGO not found" }); return; }
  const patch: Record<string, unknown> = {};
  if (req.body.quantityLiters !== undefined) patch.quantityLiters = String(req.body.quantityLiters);
  if (req.body.scheduledAt) patch.scheduledAt = new Date(req.body.scheduledAt);
  if (req.body.assignedProviderIds) patch.assignedProviderIds = req.body.assignedProviderIds;
  if (req.body.status) patch.status = req.body.status;
  if (req.body.notes !== undefined) patch.notes = req.body.notes;
  const [task] = await db.update(distributionTasksTable).set(patch).where(and(eq(distributionTasksTable.id, req.params.id), eq(distributionTasksTable.ngoId, ngo.id))).returning();
  if (!task) { res.status(404).json({ error: "Task not found" }); return; }
  res.json({ ...task, zoneName: null, quantityLiters: Number(task.quantityLiters), deliveredCount: 0, totalCount: task.assignedProviderIds.length });
});

// GET /ngos/me/providers
router.get("/me/providers", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Not authenticated" }); return; }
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

// GET /ngos/me/providers/:providerId/performance
router.get("/me/providers/:providerId/performance", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Not authenticated" }); return; }
  const [provider] = await db.select().from(providersTable).where(eq(providersTable.id, req.params.providerId));
  if (!provider) { res.status(404).json({ error: "Provider not found" }); return; }
  res.json({
    providerId: provider.id,
    companyName: provider.companyName,
    completionRate: 0.92,
    onTimeRate: 0.88,
    deliveriesCompleted: 0,
    zonesServed: 0,
  });
});

export default router;

import { Router, type Request, type Response } from "express";
import { db } from "@workspace/db";
import {
  ngosTable,
  providersTable,
  userRolesTable,
  systemConfigTable,
  auditLogTable,
  zonesTable,
  distributionTasksTable,
  driversTable,
  usersTable,
} from "@workspace/db";
import { eq, sql, desc, gte } from "drizzle-orm";
import { guardRole } from "../middlewares/requireRole";
import { writeAuditLog, createNotification } from "../lib/events";

const router = Router();

// GET /admin/dashboard
router.get("/dashboard", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "admin")) return;

  const [[pendingNgo], [pendingProvider], [activeTasks], [driversOnRoute], [zonesHigh]] =
    await Promise.all([
      db.select({ count: sql<number>`count(*)` }).from(ngosTable).where(eq(ngosTable.status, "pending")),
      db.select({ count: sql<number>`count(*)` }).from(providersTable).where(eq(providersTable.status, "pending")),
      db.select({ count: sql<number>`count(*)` }).from(distributionTasksTable).where(eq(distributionTasksTable.status, "in_progress")),
      db.select({ count: sql<number>`count(*)` }).from(driversTable).where(eq(driversTable.status, "active")),
      db.select({ count: sql<number>`count(*)` }).from(zonesTable).where(gte(zonesTable.signalCount, 5)),
    ]);

  res.json({
    pendingNgoApplications: Number(pendingNgo.count),
    pendingProviderApplications: Number(pendingProvider.count),
    activeTaskCount: Number(activeTasks.count),
    driversOnRoute: Number(driversOnRoute.count),
    zonesAboveThreshold: Number(zonesHigh.count),
    syncHealthPercent: 98.5,
  });
});

// GET /admin/applications/ngos
router.get("/applications/ngos", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "admin")) return;
  const status = req.query.status as string | undefined;
  if (status) {
    const rows = await db.select().from(ngosTable).where(eq(ngosTable.status, status as "pending" | "approved" | "rejected")).orderBy(desc(ngosTable.createdAt));
    res.json(rows);
    return;
  }
  const rows = await db.select().from(ngosTable).orderBy(desc(ngosTable.createdAt));
  res.json(rows);
});

// PATCH /admin/applications/ngos/:id/approve
router.patch("/applications/ngos/:id/approve", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "admin")) return;
  const { id } = req.params as Record<string, string>;
  const [ngo] = await db.update(ngosTable).set({ status: "approved" }).where(eq(ngosTable.id, id)).returning();
  if (!ngo) { res.status(404).json({ error: "Not found" }); return; }

  await db.insert(userRolesTable).values({ userId: ngo.userId, role: "ngo", status: "approved", profileId: ngo.id })
    .onConflictDoUpdate({ target: userRolesTable.userId, set: { role: "ngo", status: "approved", profileId: ngo.id, updatedAt: new Date() } });

  await Promise.all([
    writeAuditLog({
      actorId: req.user!.id,
      actorRole: "admin",
      action: "approve",
      entityType: "ngo_application",
      entityId: ngo.id,
      metadata: { orgName: ngo.orgName },
    }),
    createNotification({
      userId: ngo.userId,
      type: "application_approved",
      message: `Your NGO application for "${ngo.orgName}" has been approved. You can now access the NGO portal.`,
      entityId: ngo.id,
      entityType: "ngo",
    }),
  ]);

  res.json(ngo);
});

// PATCH /admin/applications/ngos/:id/reject
router.patch("/applications/ngos/:id/reject", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "admin")) return;
  const { id } = req.params as Record<string, string>;
  const { reason } = req.body;
  const [ngo] = await db.update(ngosTable).set({ status: "rejected", rejectionReason: reason }).where(eq(ngosTable.id, id)).returning();
  if (!ngo) { res.status(404).json({ error: "Not found" }); return; }

  // Revoke portal access immediately by setting role status to rejected
  await db.insert(userRolesTable).values({ userId: ngo.userId, role: "ngo", status: "rejected", profileId: ngo.id })
    .onConflictDoUpdate({ target: userRolesTable.userId, set: { status: "rejected", updatedAt: new Date() } });

  await Promise.all([
    writeAuditLog({
      actorId: req.user!.id,
      actorRole: "admin",
      action: "reject",
      entityType: "ngo_application",
      entityId: ngo.id,
      metadata: { orgName: ngo.orgName, reason },
    }),
    createNotification({
      userId: ngo.userId,
      type: "application_rejected",
      message: `Your NGO application for "${ngo.orgName}" was not approved${reason ? `: ${reason}` : "."}`,
      entityId: ngo.id,
      entityType: "ngo",
    }),
  ]);

  res.json(ngo);
});

// GET /admin/applications/providers
router.get("/applications/providers", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "admin")) return;
  const status = req.query.status as string | undefined;
  if (status) {
    const rows = await db.select().from(providersTable).where(eq(providersTable.status, status as "pending" | "approved" | "rejected")).orderBy(desc(providersTable.createdAt));
    res.json(rows);
    return;
  }
  const rows = await db.select().from(providersTable).orderBy(desc(providersTable.createdAt));
  res.json(rows);
});

// PATCH /admin/applications/providers/:id/approve
router.patch("/applications/providers/:id/approve", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "admin")) return;
  const { id } = req.params as Record<string, string>;
  const [provider] = await db.update(providersTable).set({ status: "approved" }).where(eq(providersTable.id, id)).returning();
  if (!provider) { res.status(404).json({ error: "Not found" }); return; }

  await db.insert(userRolesTable).values({ userId: provider.userId, role: "provider", status: "approved", profileId: provider.id })
    .onConflictDoUpdate({ target: userRolesTable.userId, set: { role: "provider", status: "approved", profileId: provider.id, updatedAt: new Date() } });

  await Promise.all([
    writeAuditLog({
      actorId: req.user!.id,
      actorRole: "admin",
      action: "approve",
      entityType: "provider_application",
      entityId: provider.id,
      metadata: { companyName: provider.companyName },
    }),
    createNotification({
      userId: provider.userId,
      type: "application_approved",
      message: `Your service provider application for "${provider.companyName}" has been approved. You can now access the Provider portal.`,
      entityId: provider.id,
      entityType: "provider",
    }),
  ]);

  res.json(provider);
});

// PATCH /admin/applications/providers/:id/reject
router.patch("/applications/providers/:id/reject", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "admin")) return;
  const { id } = req.params as Record<string, string>;
  const { reason } = req.body;
  const [provider] = await db.update(providersTable).set({ status: "rejected", rejectionReason: reason }).where(eq(providersTable.id, id)).returning();
  if (!provider) { res.status(404).json({ error: "Not found" }); return; }

  // Revoke portal access immediately by setting role status to rejected
  await db.insert(userRolesTable).values({ userId: provider.userId, role: "provider", status: "rejected", profileId: provider.id })
    .onConflictDoUpdate({ target: userRolesTable.userId, set: { status: "rejected", updatedAt: new Date() } });

  await Promise.all([
    writeAuditLog({
      actorId: req.user!.id,
      actorRole: "admin",
      action: "reject",
      entityType: "provider_application",
      entityId: provider.id,
      metadata: { companyName: provider.companyName, reason },
    }),
    createNotification({
      userId: provider.userId,
      type: "application_rejected",
      message: `Your service provider application for "${provider.companyName}" was not approved${reason ? `: ${reason}` : "."}`,
      entityId: provider.id,
      entityType: "provider",
    }),
  ]);

  res.json(provider);
});

// GET /admin/system-config
router.get("/system-config", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "admin")) return;
  let [config] = await db.select().from(systemConfigTable).where(eq(systemConfigTable.id, "default"));
  if (!config) {
    [config] = await db.insert(systemConfigTable).values({ id: "default" }).returning();
  }
  res.json({
    signalDensityWeight: Number(config.signalDensityWeight),
    daysSinceDeliveryWeight: Number(config.daysSinceDeliveryWeight),
    populationWeight: Number(config.populationWeight),
    signalThreshold: config.signalThreshold,
    platformFeePercent: Number(config.platformFeePercent),
    autoEscalationDays: config.autoEscalationDays,
  });
});

// PATCH /admin/system-config
router.patch("/system-config", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "admin")) return;
  const patch: Record<string, unknown> = {};
  const fields = ["signalDensityWeight", "daysSinceDeliveryWeight", "populationWeight", "signalThreshold", "platformFeePercent", "autoEscalationDays"];
  for (const f of fields) {
    if (req.body[f] !== undefined) patch[f] = req.body[f];
  }
  await db.insert(systemConfigTable).values({ id: "default" }).onConflictDoNothing();
  const [config] = await db.update(systemConfigTable).set(patch).where(eq(systemConfigTable.id, "default")).returning();

  await writeAuditLog({
    actorId: req.user!.id,
    actorRole: "admin",
    action: "update_system_config",
    entityType: "system_config",
    entityId: "default",
    metadata: patch,
  });

  res.json({
    signalDensityWeight: Number(config.signalDensityWeight),
    daysSinceDeliveryWeight: Number(config.daysSinceDeliveryWeight),
    populationWeight: Number(config.populationWeight),
    signalThreshold: config.signalThreshold,
    platformFeePercent: Number(config.platformFeePercent),
    autoEscalationDays: config.autoEscalationDays,
  });
});

// GET /admin/audit-log
router.get("/audit-log", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "admin")) return;
  const limit = parseInt(String(req.query.limit ?? "50"));
  const offset = parseInt(String(req.query.offset ?? "0"));
  const [items, [{ count }]] = await Promise.all([
    db.select().from(auditLogTable).orderBy(desc(auditLogTable.createdAt)).limit(limit).offset(offset),
    db.select({ count: sql<number>`count(*)` }).from(auditLogTable),
  ]);
  res.json({
    items: items.map(e => ({
      ...e,
      createdAt: e.createdAt.toISOString(),
    })),
    total: Number(count),
  });
});

// GET /admin/users
router.get("/users", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "admin")) return;
  const limit = parseInt(String(req.query.limit ?? "50"));
  const offset = parseInt(String(req.query.offset ?? "0"));

  const [items, [{ count }]] = await Promise.all([
    db.select({
      userId: usersTable.id,
      email: usersTable.email,
      firstName: usersTable.firstName,
      lastName: usersTable.lastName,
      role: userRolesTable.role,
      status: userRolesTable.status,
      profileId: userRolesTable.profileId,
    }).from(usersTable).leftJoin(userRolesTable, eq(usersTable.id, userRolesTable.userId)).limit(limit).offset(offset),
    db.select({ count: sql<number>`count(*)` }).from(usersTable),
  ]);

  res.json({
    items: items.map(u => ({
      userId: u.userId,
      email: u.email ?? null,
      firstName: u.firstName ?? null,
      lastName: u.lastName ?? null,
      role: u.role ?? null,
      status: u.status ?? "none",
      profileId: u.profileId ?? null,
    })),
    total: Number(count),
  });
});

// PATCH /admin/users/:userId/role
router.patch("/users/:userId/role", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "admin")) return;
  const { userId } = req.params as Record<string, string>;
  const { role } = req.body;
  const [roleRow] = await db.insert(userRolesTable).values({ userId, role, status: "approved" })
    .onConflictDoUpdate({ target: userRolesTable.userId, set: { role, status: "approved", updatedAt: new Date() } })
    .returning();
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));

  await writeAuditLog({
    actorId: req.user!.id,
    actorRole: "admin",
    action: "assign_role",
    entityType: "user",
    entityId: userId,
    metadata: { role },
  });

  res.json({
    userId,
    role: roleRow.role,
    status: roleRow.status,
    profileId: roleRow.profileId ?? null,
    email: user?.email ?? null,
    firstName: user?.firstName ?? null,
    lastName: user?.lastName ?? null,
  });
});

export default router;

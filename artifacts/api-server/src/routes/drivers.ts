import { Router, type Request, type Response } from "express";
import { db } from "@workspace/db";
import {
  driversTable,
  driverTasksTable,
  deliveryProofsTable,
  gpsPositionsTable,
  zonesTable,
  providersTable,
  userRolesTable,
} from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import { guardRole } from "../middlewares/requireRole";
import { createNotification } from "../lib/events";

const router = Router();

async function getDriverForUser(userId: string) {
  const [d] = await db.select().from(driversTable).where(eq(driversTable.userId, userId));
  return d ?? null;
}

// POST /drivers/apply
router.post("/apply", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Not authenticated" }); return; }
  const { driverType, providerId, phone, vehicleType } = req.body;
  const [driver] = await db.insert(driversTable).values({
    userId: req.user!.id,
    driverType: driverType ?? "independent",
    providerId: providerId ?? null,
    phone: phone ?? null,
    vehicleType: vehicleType ?? null,
    status: providerId ? "pending" : "active",
  }).returning();
  const driverStatus = providerId ? "pending" : "approved";
  await db.insert(userRolesTable).values({ userId: req.user!.id, role: "driver", status: driverStatus, profileId: driver.id })
    .onConflictDoUpdate({ target: userRolesTable.userId, set: { role: "driver", status: driverStatus, profileId: driver.id, updatedAt: new Date() } });
  res.status(201).json({ ...driver, providerName: null });
});

// GET /drivers/me
router.get("/me", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "driver")) return;
  const driver = await getDriverForUser(req.user!.id);
  if (!driver) { res.status(404).json({ error: "Driver not found" }); return; }
  let providerName: string | null = null;
  if (driver.providerId) {
    const [p] = await db.select().from(providersTable).where(eq(providersTable.id, driver.providerId));
    providerName = p?.companyName ?? null;
  }
  res.json({ ...driver, providerName });
});

// GET /drivers/me/dashboard
router.get("/me/dashboard", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "driver")) return;
  const driver = await getDriverForUser(req.user!.id);
  if (!driver) { res.status(404).json({ error: "Driver not found" }); return; }
  const tasks = await db.select().from(driverTasksTable).where(eq(driverTasksTable.driverId, driver.id));
  const completed = tasks.filter(t => t.status === "delivered");
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const completedToday = completed.filter(t => t.deliveredAt && new Date(t.deliveredAt) >= today).length;
  const [activeTask] = await db.select().from(driverTasksTable)
    .where(and(eq(driverTasksTable.driverId, driver.id), eq(driverTasksTable.status, "in_progress")))
    .orderBy(desc(driverTasksTable.createdAt));

  res.json({
    completedToday,
    completedTotal: completed.length,
    onTimeRate: 0.9,
    activeTask: activeTask ? {
      id: activeTask.id,
      status: activeTask.status,
      taskType: activeTask.taskType,
      zoneId: activeTask.zoneId ?? null,
      zoneName: null,
      providerId: activeTask.providerId ?? null,
      providerName: null,
      scheduledAt: activeTask.scheduledAt?.toISOString() ?? null,
      quantityLiters: activeTask.quantityLiters ? Number(activeTask.quantityLiters) : null,
      routeData: activeTask.routeData ?? null,
      createdAt: activeTask.createdAt.toISOString(),
    } : null,
  });
});

// GET /drivers/me/tasks
router.get("/me/tasks", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "driver")) return;
  const driver = await getDriverForUser(req.user!.id);
  if (!driver) { res.status(404).json({ error: "Driver not found" }); return; }
  let tasks = await db.select({
    task: driverTasksTable,
    zone: zonesTable,
    provider: providersTable,
  }).from(driverTasksTable)
    .leftJoin(zonesTable, eq(driverTasksTable.zoneId, zonesTable.id))
    .leftJoin(providersTable, eq(driverTasksTable.providerId, providersTable.id))
    .where(eq(driverTasksTable.driverId, driver.id))
    .orderBy(desc(driverTasksTable.createdAt));

  if (req.query.status) tasks = tasks.filter(t => t.task.status === req.query.status);

  res.json(tasks.map(({ task, zone, provider }) => ({
    id: task.id,
    status: task.status,
    taskType: task.taskType,
    zoneId: task.zoneId ?? null,
    zoneName: zone?.name ?? null,
    providerId: task.providerId ?? null,
    providerName: provider?.companyName ?? null,
    scheduledAt: task.scheduledAt?.toISOString() ?? null,
    quantityLiters: task.quantityLiters ? Number(task.quantityLiters) : null,
    routeData: task.routeData ?? null,
    createdAt: task.createdAt.toISOString(),
  })));
});

// POST /drivers/me/tasks/:taskId/accept
router.post("/me/tasks/:taskId/accept", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "driver")) return;
  const driver = await getDriverForUser(req.user!.id);
  if (!driver) { res.status(404).json({ error: "Driver not found" }); return; }
  const [task] = await db.update(driverTasksTable).set({ status: "pending" })
    .where(and(eq(driverTasksTable.id, (req.params.taskId as string)), eq(driverTasksTable.driverId, driver.id))).returning();
  if (!task) { res.status(404).json({ error: "Task not found" }); return; }
  res.json({ id: task.id, status: task.status, taskType: task.taskType, zoneId: task.zoneId ?? null, zoneName: null, providerId: task.providerId ?? null, providerName: null, scheduledAt: task.scheduledAt?.toISOString() ?? null, quantityLiters: task.quantityLiters ? Number(task.quantityLiters) : null, routeData: task.routeData ?? null, createdAt: task.createdAt.toISOString() });
});

// POST /drivers/me/tasks/:taskId/reject
router.post("/me/tasks/:taskId/reject", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "driver")) return;
  const driver = await getDriverForUser(req.user!.id);
  if (!driver) { res.status(404).json({ error: "Driver not found" }); return; }
  const [task] = await db.update(driverTasksTable).set({ status: "rejected" })
    .where(and(eq(driverTasksTable.id, (req.params.taskId as string)), eq(driverTasksTable.driverId, driver.id))).returning();
  if (!task) { res.status(404).json({ error: "Task not found" }); return; }
  res.json({ id: task.id, status: task.status, taskType: task.taskType, zoneId: task.zoneId ?? null, zoneName: null, providerId: task.providerId ?? null, providerName: null, scheduledAt: task.scheduledAt?.toISOString() ?? null, quantityLiters: task.quantityLiters ? Number(task.quantityLiters) : null, routeData: task.routeData ?? null, createdAt: task.createdAt.toISOString() });
});

// PATCH /drivers/me/tasks/:taskId/start
router.patch("/me/tasks/:taskId/start", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "driver")) return;
  const driver = await getDriverForUser(req.user!.id);
  if (!driver) { res.status(404).json({ error: "Driver not found" }); return; }
  const [task] = await db.update(driverTasksTable).set({ status: "in_progress", startedAt: new Date() })
    .where(and(eq(driverTasksTable.id, (req.params.taskId as string)), eq(driverTasksTable.driverId, driver.id))).returning();
  if (!task) { res.status(404).json({ error: "Task not found" }); return; }
  res.json({ id: task.id, status: task.status, taskType: task.taskType, zoneId: task.zoneId ?? null, zoneName: null, providerId: task.providerId ?? null, providerName: null, scheduledAt: task.scheduledAt?.toISOString() ?? null, quantityLiters: task.quantityLiters ? Number(task.quantityLiters) : null, routeData: task.routeData ?? null, createdAt: task.createdAt.toISOString() });
});

// POST /drivers/me/tasks/:taskId/proof
router.post("/me/tasks/:taskId/proof", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "driver")) return;
  const driver = await getDriverForUser(req.user!.id);
  if (!driver) { res.status(404).json({ error: "Driver not found" }); return; }
  const { photoUrl, signatureUrl, notes } = req.body;

  // Verify this task belongs to the driver before marking delivered and inserting proof
  const [ownedTask] = await db.select().from(driverTasksTable)
    .where(and(eq(driverTasksTable.id, (req.params.taskId as string)), eq(driverTasksTable.driverId, driver.id)));
  if (!ownedTask) { res.status(403).json({ error: "Forbidden" }); return; }

  await db.update(driverTasksTable).set({ status: "delivered", deliveredAt: new Date() })
    .where(eq(driverTasksTable.id, ownedTask.id));

  const [proof] = await db.insert(deliveryProofsTable).values({
    taskId: (req.params.taskId as string),
    photoUrl,
    signatureUrl: signatureUrl ?? null,
    notes: notes ?? null,
  }).returning();

  // Notify the provider that a proof was submitted
  if (ownedTask.providerId) {
    const [providerRow] = await db.select({ userId: providersTable.userId, companyName: providersTable.companyName })
      .from(providersTable).where(eq(providersTable.id, ownedTask.providerId));
    if (providerRow) {
      await createNotification({
        userId: providerRow.userId,
        type: "proof_submitted",
        message: `A driver has submitted delivery proof for task ${ownedTask.id.slice(0, 8)}.`,
        entityId: proof.id,
        entityType: "delivery_proof",
      });
    }
  }

  res.status(201).json({
    id: proof.id,
    taskId: proof.taskId,
    photoUrl: proof.photoUrl,
    signatureUrl: proof.signatureUrl ?? null,
    notes: proof.notes ?? null,
    submittedAt: proof.submittedAt.toISOString(),
  });
});

// POST /drivers/me/gps
router.post("/me/gps", async (req: Request, res: Response) => {
  if (!await guardRole(req, res, "driver")) return;
  const driver = await getDriverForUser(req.user!.id);
  if (!driver) { res.status(404).json({ error: "Driver not found" }); return; }
  const { lat, lng, accuracy, taskId, recordedAt } = req.body;
  const [pos] = await db.insert(gpsPositionsTable).values({
    driverId: driver.id,
    taskId: taskId ?? null,
    lat: String(lat),
    lng: String(lng),
    accuracy: accuracy ? String(accuracy) : null,
    recordedAt: recordedAt ? new Date(recordedAt) : new Date(),
  }).returning();
  res.json({ lat: Number(pos.lat), lng: Number(pos.lng), accuracy: pos.accuracy ? Number(pos.accuracy) : null, taskId: pos.taskId ?? null, recordedAt: pos.recordedAt.toISOString() });
});

export default router;

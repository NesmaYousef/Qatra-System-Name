/**
 * Demo / MVP Quick-Access routes
 * These endpoints allow anyone logged in to instantly switch to any role
 * with realistic seeded data. Intended for MVP demos only.
 */
import { Router, type Request, type Response } from "express";
import { db } from "@workspace/db";
import {
  usersTable,
  userRolesTable,
  ngosTable,
  zonesTable,
  providersTable,
  driversTable,
  citizensTable,
  distributionTasksTable,
  providerNgoTasksTable,
  driverTasksTable,
  deliveryProofsTable,
  gpsPositionsTable,
  subscriptionsTable,
  deliveryOrdersTable,
} from "@workspace/db";
import { eq, sql } from "drizzle-orm";

const router = Router();

// ─── Ghost IDs (stable across reseeds) ──────────────────────────────────────
const G = {
  ngoUserId: "demo-ghost-ngo",
  provider1UserId: "demo-ghost-prov1",
  provider2UserId: "demo-ghost-prov2",
  driver1UserId: "demo-ghost-drv1",
  driver2UserId: "demo-ghost-drv2",
  citizenUserId: "demo-ghost-ctz",
  ngoId: "demo-ghost-ngo-profile",
  provider1Id: "demo-ghost-prov1-profile",
  provider2Id: "demo-ghost-prov2-profile",
  driver1Id: "demo-ghost-drv1-profile",
  driver2Id: "demo-ghost-drv2-profile",
  citizenId: "demo-ghost-ctz-profile",
  zoneNorth: "demo-zone-gz-north",
  zoneKhan: "demo-zone-khan-yunis",
  zoneRafah: "demo-zone-rafah",
  distTask1: "demo-dist-task-1",
  distTask2: "demo-dist-task-2",
  distTask3: "demo-dist-task-3",
  pnt1: "demo-pnt-1",
  pnt3: "demo-pnt-3",
  dt1: "demo-dt-1",
  dt3: "demo-dt-3",
  proof3: "demo-proof-3",
} as const;

// ─── Seed ghost infrastructure (idempotent) ──────────────────────────────────
async function seedGhostInfra() {
  const now = new Date();

  // Ghost users
  await db.insert(usersTable).values([
    { id: G.ngoUserId, firstName: "UNRWA", lastName: "Demo", email: "ngo@demo.qatra" },
    { id: G.provider1UserId, firstName: "Al-Bahar", lastName: "Demo", email: "prov1@demo.qatra" },
    { id: G.provider2UserId, firstName: "Palestine Water", lastName: "Demo", email: "prov2@demo.qatra" },
    { id: G.driver1UserId, firstName: "Mohammed", lastName: "Al-Rashid", email: "drv1@demo.qatra" },
    { id: G.driver2UserId, firstName: "Ahmad", lastName: "Hassan Saleh", email: "drv2@demo.qatra" },
    { id: G.citizenUserId, firstName: "Layla", lastName: "Demo", email: "ctz@demo.qatra" },
  ]).onConflictDoNothing();

  // Ghost NGO
  await db.insert(ngosTable).values({
    id: G.ngoId,
    userId: G.ngoUserId,
    orgName: "UNRWA Water Division",
    contactEmail: "water@unrwa.org",
    country: "Palestine",
    description: "UN Relief and Works Agency — Water & Sanitation Programme serving Gaza.",
    status: "approved",
  }).onConflictDoNothing();

  // Zones
  await db.insert(zonesTable).values([
    {
      id: G.zoneNorth,
      ngoId: G.ngoId,
      name: "Gaza City North",
      description: "Northern residential district with dense population",
      populationEstimate: 45000,
      status: "active",
      signalCount: 23,
      lastDeliveryAt: new Date(now.getTime() - 5 * 86400000),
    },
    {
      id: G.zoneKhan,
      ngoId: G.ngoId,
      name: "Khan Yunis Central",
      description: "Central district — highest priority, 12 days since last delivery",
      populationEstimate: 32000,
      status: "active",
      signalCount: 47,
      lastDeliveryAt: new Date(now.getTime() - 12 * 86400000),
    },
    {
      id: G.zoneRafah,
      ngoId: G.ngoId,
      name: "Rafah East",
      description: "Eastern Rafah camp — recently served",
      populationEstimate: 28000,
      status: "active",
      signalCount: 15,
      lastDeliveryAt: new Date(now.getTime() - 2 * 86400000),
    },
  ]).onConflictDoNothing();

  // Ghost providers
  await db.insert(providersTable).values([
    {
      id: G.provider1Id,
      userId: G.provider1UserId,
      companyName: "Al-Bahar Water Services",
      contactEmail: "ops@albahar.ps",
      description: "Gaza's primary water delivery network — humanitarian and commercial",
      status: "approved",
      operatingModes: ["humanitarian", "commercial"],
    },
    {
      id: G.provider2Id,
      userId: G.provider2UserId,
      companyName: "Palestine Water Tech",
      contactEmail: "info@pwt.ps",
      description: "Commercial water purification and door-to-door delivery",
      status: "approved",
      operatingModes: ["commercial"],
    },
  ]).onConflictDoNothing();

  // Ghost drivers
  await db.insert(driversTable).values([
    {
      id: G.driver1Id,
      userId: G.driver1UserId,
      driverType: "owned",
      providerId: G.provider1Id,
      status: "active",
      phone: "+970-598-123456",
      vehicleType: "Water Tanker (10,000L)",
    },
    {
      id: G.driver2Id,
      userId: G.driver2UserId,
      driverType: "owned",
      providerId: G.provider1Id,
      status: "active",
      phone: "+970-599-654321",
      vehicleType: "Water Tanker (5,000L)",
    },
  ]).onConflictDoNothing();

  // Distribution tasks (NGO → Provider 1)
  await db.insert(distributionTasksTable).values([
    {
      id: G.distTask1,
      ngoId: G.ngoId,
      zoneId: G.zoneKhan,
      status: "in_progress",
      quantityLiters: "18000",
      scheduledAt: new Date(now.getTime() - 86400000),
      assignedProviderIds: [G.provider1Id],
      notes: "Priority dispatch — Khan Yunis critical shortage",
    },
    {
      id: G.distTask2,
      ngoId: G.ngoId,
      zoneId: G.zoneNorth,
      status: "pending",
      quantityLiters: "12000",
      scheduledAt: new Date(now.getTime() + 2 * 86400000),
      assignedProviderIds: [G.provider1Id],
      notes: "Scheduled northern sector delivery",
    },
    {
      id: G.distTask3,
      ngoId: G.ngoId,
      zoneId: G.zoneRafah,
      status: "delivered",
      quantityLiters: "8000",
      scheduledAt: new Date(now.getTime() - 7 * 86400000),
      assignedProviderIds: [G.provider1Id],
      notes: "Completed — Rafah East water distribution",
    },
  ]).onConflictDoNothing();

  // Provider NGO tasks (ghost)
  await db.insert(providerNgoTasksTable).values([
    {
      id: G.pnt1,
      distributionTaskId: G.distTask1,
      providerId: G.provider1Id,
      status: "in_progress",
      assignedDriverId: G.driver1Id,
    },
    {
      id: G.pnt3,
      distributionTaskId: G.distTask3,
      providerId: G.provider1Id,
      status: "delivered",
      assignedDriverId: G.driver1Id,
    },
  ]).onConflictDoNothing();

  // Driver tasks (ghost)
  await db.insert(driverTasksTable).values([
    {
      id: G.dt1,
      driverId: G.driver1Id,
      providerNgoTaskId: G.pnt1,
      taskType: "humanitarian",
      status: "in_progress",
      zoneId: G.zoneKhan,
      providerId: G.provider1Id,
      scheduledAt: new Date(now.getTime() - 86400000),
      quantityLiters: "18000",
      startedAt: new Date(now.getTime() - 7200000),
    },
    {
      id: G.dt3,
      driverId: G.driver1Id,
      providerNgoTaskId: G.pnt3,
      taskType: "humanitarian",
      status: "delivered",
      zoneId: G.zoneRafah,
      providerId: G.provider1Id,
      scheduledAt: new Date(now.getTime() - 7 * 86400000),
      quantityLiters: "8000",
      startedAt: new Date(now.getTime() - 7 * 86400000 + 3600000),
      deliveredAt: new Date(now.getTime() - 7 * 86400000 + 5 * 3600000),
    },
  ]).onConflictDoNothing();

  // Delivery proof
  await db.insert(deliveryProofsTable).values({
    id: G.proof3,
    taskId: G.dt3,
    photoUrl: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&q=80",
    notes: "Water delivered to community distribution point at Rafah East. Approx. 800 households served.",
    submittedAt: new Date(now.getTime() - 7 * 86400000 + 5 * 3600000),
  }).onConflictDoNothing();

  // GPS position for active driver
  await db.insert(gpsPositionsTable).values({
    driverId: G.driver1Id,
    taskId: G.dt1,
    lat: "31.3452",
    lng: "34.3061",
    recordedAt: new Date(now.getTime() - 60000),
  }).onConflictDoNothing();

  // Ghost citizen
  await db.insert(citizensTable).values({
    id: G.citizenId,
    userId: G.citizenUserId,
    zoneId: G.zoneNorth,
    lat: "31.5200",
    lng: "34.4500",
  }).onConflictDoNothing();

  // Ghost citizen subscriptions + orders
  await db.insert(subscriptionsTable).values([
    {
      id: "demo-sub-ghost-1",
      citizenId: G.citizenId,
      providerId: G.provider1Id,
      planName: "Weekly 500L",
      pricePerDelivery: "25.00",
      frequency: "weekly",
      status: "active",
      mockPaymentToken: "mock_tok_ghost_1",
    },
  ]).onConflictDoNothing();

  await db.insert(deliveryOrdersTable).values([
    {
      id: "demo-order-ghost-1",
      citizenId: G.citizenId,
      providerId: G.provider1Id,
      status: "delivered",
      quantityLiters: "500",
      totalAmount: "25.00",
      taskId: G.dt3,
      mockPaymentToken: "mock_tok_ghost_ord",
    },
  ]).onConflictDoNothing();
}

// ─── Helper: find-or-create pattern ─────────────────────────────────────────
async function findOrCreate<T extends { id: string }>(
  table: any,
  whereClause: any,
  insertValues: any,
): Promise<T> {
  const existing = await db.select().from(table).where(whereClause).limit(1);
  if (existing[0]) return existing[0] as T;
  const created = await db.insert(table).values(insertValues).returning();
  return (created as any)[0] as T;
}

// ─── POST /api/demo/switch/:role ─────────────────────────────────────────────
router.post("/switch/:role", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  const role = req.params.role as "admin" | "ngo" | "provider" | "driver" | "citizen";
  const userId = req.user!.id;
  const now = new Date();

  const validRoles = ["admin", "ngo", "provider", "driver", "citizen"];
  if (!validRoles.includes(role)) {
    res.status(400).json({ error: "Invalid role" });
    return;
  }

  // Seed ghost infra before anything
  await seedGhostInfra();

  let profileId: string | null = null;
  let redirectTo = "/";

  if (role === "admin") {
    await db
      .insert(userRolesTable)
      .values({ userId, role: "admin", status: "approved", profileId: null })
      .onConflictDoUpdate({
        target: userRolesTable.userId,
        set: { role: "admin", status: "approved", profileId: null, updatedAt: now },
      });
    redirectTo = "/admin";
  }

  else if (role === "ngo") {
    // Create NGO profile for current user
    const ngo = await findOrCreate(
      ngosTable,
      eq(ngosTable.userId, userId),
      {
        userId,
        orgName: "UNRWA Water Division",
        contactEmail: "water@unrwa.org",
        country: "Palestine",
        description: "UN Relief and Works Agency — Water & Sanitation Programme.",
        status: "approved",
      },
    );

    // Create zones for this user's NGO if none exist
    const existingZones = await db.select({ id: zonesTable.id }).from(zonesTable).where(eq(zonesTable.ngoId, ngo.id)).limit(1);
    if (!existingZones.length) {
      const [z1, z2, z3] = await db.insert(zonesTable).values([
        {
          ngoId: ngo.id,
          name: "Gaza City North",
          description: "Northern residential district",
          populationEstimate: 45000,
          status: "active",
          signalCount: 23,
          lastDeliveryAt: new Date(now.getTime() - 5 * 86400000),
        },
        {
          ngoId: ngo.id,
          name: "Khan Yunis Central",
          description: "Central district — critical water shortage",
          populationEstimate: 32000,
          status: "active",
          signalCount: 47,
          lastDeliveryAt: new Date(now.getTime() - 12 * 86400000),
        },
        {
          ngoId: ngo.id,
          name: "Rafah East",
          description: "Eastern Rafah camp zone",
          populationEstimate: 28000,
          status: "active",
          signalCount: 15,
          lastDeliveryAt: new Date(now.getTime() - 2 * 86400000),
        },
      ]).returning();

      // Create distribution tasks for these zones
      const [dt1, dt2] = await db.insert(distributionTasksTable).values([
        {
          ngoId: ngo.id,
          zoneId: z2.id, // Khan Yunis — high priority
          status: "in_progress",
          quantityLiters: "18000",
          scheduledAt: new Date(now.getTime() - 86400000),
          assignedProviderIds: [G.provider1Id],
          notes: "Priority delivery — Khan Yunis critical shortage",
        },
        {
          ngoId: ngo.id,
          zoneId: z1.id,
          status: "pending",
          quantityLiters: "12000",
          scheduledAt: new Date(now.getTime() + 2 * 86400000),
          assignedProviderIds: [G.provider1Id],
        },
        {
          ngoId: ngo.id,
          zoneId: z3.id,
          status: "delivered",
          quantityLiters: "8000",
          scheduledAt: new Date(now.getTime() - 7 * 86400000),
          assignedProviderIds: [G.provider1Id],
        },
      ]).returning();
    }

    profileId = ngo.id;
    await db
      .insert(userRolesTable)
      .values({ userId, role: "ngo", status: "approved", profileId })
      .onConflictDoUpdate({
        target: userRolesTable.userId,
        set: { role: "ngo", status: "approved", profileId, updatedAt: now },
      });
    redirectTo = "/ngo";
  }

  else if (role === "provider") {
    // Create provider profile for current user
    const provider = await findOrCreate(
      providersTable,
      eq(providersTable.userId, userId),
      {
        userId,
        companyName: "Al-Bahar Water Services",
        contactEmail: "ops@albahar.ps",
        description: "Gaza's primary water delivery network — humanitarian and commercial operations.",
        status: "approved",
        operatingModes: ["humanitarian", "commercial"],
      },
    );

    profileId = provider.id;

    // Create provider_ngo_tasks linking ghost dist tasks to this provider
    const existingPnts = await db.select({ id: providerNgoTasksTable.id }).from(providerNgoTasksTable).where(eq(providerNgoTasksTable.providerId, provider.id)).limit(1);
    if (!existingPnts.length) {
      // Find ghost distribution tasks
      const distTasks = await db.select().from(distributionTasksTable).where(eq(distributionTasksTable.id, G.distTask1)).limit(1);
      const distTask3 = await db.select().from(distributionTasksTable).where(eq(distributionTasksTable.id, G.distTask3)).limit(1);
      const distTask2 = await db.select().from(distributionTasksTable).where(eq(distributionTasksTable.id, G.distTask2)).limit(1);

      // Create drivers for this provider (ghost ones)
      // Re-use ghost drivers but we create local driver tasks below

      const [pnt1, pnt2, pnt3] = await db.insert(providerNgoTasksTable).values([
        {
          distributionTaskId: G.distTask1,
          providerId: provider.id,
          status: "in_progress",
          assignedDriverId: G.driver1Id,
        },
        {
          distributionTaskId: G.distTask2,
          providerId: provider.id,
          status: "pending",
          assignedDriverId: null,
        },
        {
          distributionTaskId: G.distTask3,
          providerId: provider.id,
          status: "delivered",
          assignedDriverId: G.driver2Id,
        },
      ]).returning();

      // Driver tasks for ghost drivers in this provider's context
      await db.insert(driverTasksTable).values([
        {
          driverId: G.driver1Id,
          providerNgoTaskId: pnt1.id,
          taskType: "humanitarian",
          status: "in_progress",
          zoneId: G.zoneKhan,
          providerId: provider.id,
          scheduledAt: new Date(now.getTime() - 86400000),
          quantityLiters: "18000",
          startedAt: new Date(now.getTime() - 7200000),
        },
        {
          driverId: G.driver2Id,
          providerNgoTaskId: pnt3.id,
          taskType: "humanitarian",
          status: "delivered",
          zoneId: G.zoneRafah,
          providerId: provider.id,
          scheduledAt: new Date(now.getTime() - 7 * 86400000),
          quantityLiters: "8000",
          startedAt: new Date(now.getTime() - 7 * 86400000 + 3600000),
          deliveredAt: new Date(now.getTime() - 7 * 86400000 + 5 * 3600000),
        },
      ]).onConflictDoNothing();
    }

    // Ensure ghost drivers are linked to this provider (update their provider FK)
    await db.update(driversTable).set({ providerId: provider.id }).where(eq(driversTable.id, G.driver1Id));
    await db.update(driversTable).set({ providerId: provider.id }).where(eq(driversTable.id, G.driver2Id));

    await db
      .insert(userRolesTable)
      .values({ userId, role: "provider", status: "approved", profileId })
      .onConflictDoUpdate({
        target: userRolesTable.userId,
        set: { role: "provider", status: "approved", profileId, updatedAt: now },
      });
    redirectTo = "/provider";
  }

  else if (role === "driver") {
    // Find or create driver profile
    const existingDriver = await db.select().from(driversTable).where(eq(driversTable.userId, userId)).limit(1);
    let driver = existingDriver[0];
    if (!driver) {
      [driver] = await db.insert(driversTable).values({
        userId,
        driverType: "owned",
        providerId: G.provider1Id,
        status: "active",
        phone: "+970-598-000001",
        vehicleType: "Water Tanker (10,000L)",
      }).returning();
    } else {
      await db.update(driversTable).set({ status: "active", providerId: G.provider1Id }).where(eq(driversTable.userId, userId));
    }

    // Create driver tasks for this driver if none
    const existingDt = await db.select().from(driverTasksTable).where(eq(driverTasksTable.driverId, driver.id)).limit(1);
    if (!existingDt.length) {
      // Create a provider_ngo_task for this driver
      const [pnt] = await db.insert(providerNgoTasksTable).values({
        distributionTaskId: G.distTask1,
        providerId: G.provider1Id,
        status: "in_progress",
        assignedDriverId: driver.id,
      }).returning();

      const [inProgressTask] = await db.insert(driverTasksTable).values({
        driverId: driver.id,
        providerNgoTaskId: pnt.id,
        taskType: "humanitarian",
        status: "in_progress",
        zoneId: G.zoneKhan,
        providerId: G.provider1Id,
        scheduledAt: new Date(now.getTime() - 3600000),
        quantityLiters: "10000",
        startedAt: new Date(now.getTime() - 1800000),
      }).returning();

      // GPS position for active task
      await db.insert(gpsPositionsTable).values({
        driverId: driver.id,
        taskId: inProgressTask.id,
        lat: "31.3452",
        lng: "34.3061",
        recordedAt: new Date(),
      });

      // A completed task with proof
      const [pnt2] = await db.insert(providerNgoTasksTable).values({
        distributionTaskId: G.distTask3,
        providerId: G.provider1Id,
        status: "delivered",
        assignedDriverId: driver.id,
      }).returning();
      const [doneTask] = await db.insert(driverTasksTable).values({
        driverId: driver.id,
        providerNgoTaskId: pnt2.id,
        taskType: "humanitarian",
        status: "delivered",
        zoneId: G.zoneRafah,
        providerId: G.provider1Id,
        scheduledAt: new Date(now.getTime() - 5 * 86400000),
        quantityLiters: "8000",
        startedAt: new Date(now.getTime() - 5 * 86400000 + 3600000),
        deliveredAt: new Date(now.getTime() - 5 * 86400000 + 5 * 3600000),
      }).returning();
      await db.insert(deliveryProofsTable).values({
        taskId: doneTask.id,
        photoUrl: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600&q=80",
        notes: "Water delivered to community distribution point. All households served.",
        submittedAt: new Date(now.getTime() - 5 * 86400000 + 5 * 3600000),
      });
    }

    profileId = driver.id;
    await db
      .insert(userRolesTable)
      .values({ userId, role: "driver", status: "approved", profileId })
      .onConflictDoUpdate({
        target: userRolesTable.userId,
        set: { role: "driver", status: "approved", profileId, updatedAt: now },
      });
    redirectTo = "/driver";
  }

  else if (role === "citizen") {
    // Find or create citizen
    const existingCitizen = await db.select().from(citizensTable).where(eq(citizensTable.userId, userId)).limit(1);
    let citizen = existingCitizen[0];
    if (!citizen) {
      [citizen] = await db.insert(citizensTable).values({
        userId,
        zoneId: G.zoneKhan, // High priority zone for drama
        lat: "31.3452",
        lng: "34.3061",
      }).returning();
    }

    // Create subscriptions + orders if none
    const existingSubs = await db.select().from(subscriptionsTable).where(eq(subscriptionsTable.citizenId, citizen.id)).limit(1);
    if (!existingSubs.length) {
      await db.insert(subscriptionsTable).values([
        {
          citizenId: citizen.id,
          providerId: G.provider1Id,
          planName: "Weekly 500L",
          pricePerDelivery: "25.00",
          frequency: "weekly",
          status: "active",
          mockPaymentToken: "mock_tok_demo_1",
        },
        {
          citizenId: citizen.id,
          providerId: G.provider2Id,
          planName: "Monthly Premium",
          pricePerDelivery: "85.00",
          frequency: "monthly",
          status: "active",
          mockPaymentToken: "mock_tok_demo_2",
        },
      ]);

      await db.insert(deliveryOrdersTable).values([
        {
          citizenId: citizen.id,
          providerId: G.provider1Id,
          status: "dispatched",
          quantityLiters: "500",
          totalAmount: "25.00",
          taskId: G.dt1,
          mockPaymentToken: "mock_tok_demo_ord1",
        },
        {
          citizenId: citizen.id,
          providerId: G.provider2Id,
          status: "delivered",
          quantityLiters: "200",
          totalAmount: "15.00",
          taskId: G.dt3,
          mockPaymentToken: "mock_tok_demo_ord2",
        },
      ]);
    }

    profileId = citizen.id;
    await db
      .insert(userRolesTable)
      .values({ userId, role: "citizen", status: "approved", profileId })
      .onConflictDoUpdate({
        target: userRolesTable.userId,
        set: { role: "citizen", status: "approved", profileId, updatedAt: now },
      });
    redirectTo = "/citizen";
  }

  res.json({ role, redirectTo, profileId });
});

// ─── GET /api/demo/status — check if ghost infra is seeded ──────────────────
router.get("/status", async (_req: Request, res: Response) => {
  const [zone] = await db.select({ id: zonesTable.id }).from(zonesTable).where(eq(zonesTable.id, G.zoneKhan)).limit(1);
  res.json({ seeded: !!zone });
});

export default router;

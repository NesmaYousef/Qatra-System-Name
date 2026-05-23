import { Router, type Request, type Response } from "express";
import { db } from "@workspace/db";
import { zonesTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

// GET /zones
router.get("/", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Not authenticated" }); return; }
  const zones = await db.select().from(zonesTable);
  res.json(zones);
});

// GET /zones/priority-heatmap
router.get("/priority-heatmap", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Not authenticated" }); return; }
  const zones = await db.select().from(zonesTable);
  res.json(zones.map(z => ({
    zoneId: z.id,
    zoneName: z.name,
    priorityScore: Math.min(z.signalCount * 5, 100),
    signalCount: z.signalCount,
    boundary: z.boundary ?? null,
  })));
});

// GET /zones/:id/priority
router.get("/:id/priority", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Not authenticated" }); return; }
  const [zone] = await db.select().from(zonesTable).where(eq(zonesTable.id, (req.params.id as string)));
  if (!zone) { res.status(404).json({ error: "Zone not found" }); return; }
  const days = zone.lastDeliveryAt
    ? Math.floor((Date.now() - new Date(zone.lastDeliveryAt).getTime()) / 86400000)
    : null;
  res.json({
    zoneId: zone.id,
    zoneName: zone.name,
    priorityScore: Math.min(zone.signalCount * 5 + (days ?? 0) * 3, 100),
    signalCount: zone.signalCount,
    daysSinceLastDelivery: days,
    lastDeliveryAt: zone.lastDeliveryAt?.toISOString() ?? null,
    nextScheduledAt: null,
  });
});

export default router;

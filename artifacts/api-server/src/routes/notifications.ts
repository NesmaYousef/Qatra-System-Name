import { Router, type Request, type Response } from "express";
import { db } from "@workspace/db";
import { notificationsTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";

const router = Router();

// GET /notifications
router.get("/", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Not authenticated" }); return; }
  let query = db.select().from(notificationsTable)
    .where(eq(notificationsTable.userId, req.user!.id))
    .orderBy(desc(notificationsTable.createdAt));
  const rows = await query;
  const unreadOnly = req.query.unreadOnly === "true";
  res.json(unreadOnly ? rows.filter(n => !n.read) : rows);
});

// PATCH /notifications/:id/read
router.patch("/:id/read", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Not authenticated" }); return; }
  const [n] = await db.update(notificationsTable).set({ read: true })
    .where(and(eq(notificationsTable.id, (req.params.id as string)), eq(notificationsTable.userId, req.user!.id)))
    .returning();
  if (!n) { res.status(404).json({ error: "Notification not found" }); return; }
  res.json(n);
});

// PATCH /notifications/read-all
router.patch("/read-all", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) { res.status(401).json({ error: "Not authenticated" }); return; }
  const result = await db.update(notificationsTable).set({ read: true })
    .where(and(eq(notificationsTable.userId, req.user!.id), eq(notificationsTable.read, false)))
    .returning();
  res.json({ updated: result.length });
});

export default router;

import { Router, type Request, type Response } from "express";
import { db } from "@workspace/db";
import {
  userRolesTable,
  citizensTable,
  ngosTable,
  providersTable,
  driversTable,
} from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

router.get("/me/role", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  const userId = req.user.id;
  const [roleRow] = await db
    .select()
    .from(userRolesTable)
    .where(eq(userRolesTable.userId, userId));

  if (!roleRow) {
    res.json({
      userId,
      role: null,
      status: "none",
      profileId: null,
      email: req.user.email ?? null,
      firstName: req.user.firstName ?? null,
      lastName: req.user.lastName ?? null,
    });
    return;
  }

  res.json({
    userId,
    role: roleRow.role,
    status: roleRow.status,
    profileId: roleRow.profileId ?? null,
    email: req.user.email ?? null,
    firstName: req.user.firstName ?? null,
    lastName: req.user.lastName ?? null,
  });
});

router.post("/me/role/assign", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  const { role } = req.body;
  if (role !== "citizen") {
    res.status(400).json({ error: "Only citizen role can be self-assigned" });
    return;
  }

  const userId = req.user.id;
  const existing = await db
    .select()
    .from(userRolesTable)
    .where(eq(userRolesTable.userId, userId));
  if (existing.length > 0) {
    res.status(400).json({ error: "Role already assigned" });
    return;
  }

  const [roleRow] = await db
    .insert(userRolesTable)
    .values({ userId, role: "citizen", status: "approved" })
    .returning();

  res.json({
    userId,
    role: roleRow.role,
    status: roleRow.status,
    profileId: roleRow.profileId ?? null,
    email: req.user.email ?? null,
    firstName: req.user.firstName ?? null,
    lastName: req.user.lastName ?? null,
  });
});

export default router;

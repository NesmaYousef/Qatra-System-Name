import type { Request, Response, NextFunction } from "express";
import { db } from "@workspace/db";
import { userRolesTable } from "@workspace/db";
import { eq } from "drizzle-orm";

type Role = "admin" | "ngo" | "provider" | "driver" | "citizen";

/**
 * Middleware factory — verifies both authentication AND a specific role.
 * Returns 401 if not authenticated, 403 if wrong/missing role.
 */
export function requireRole(role: Role) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (!req.isAuthenticated()) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }

    const [roleRow] = await db
      .select({ role: userRolesTable.role, status: userRolesTable.status })
      .from(userRolesTable)
      .where(eq(userRolesTable.userId, req.user!.id));

    if (!roleRow || roleRow.role !== role || roleRow.status !== "approved") {
      res.status(403).json({ error: "Forbidden: insufficient role" });
      return;
    }

    next();
  };
}

/**
 * Lightweight guard used inline (non-middleware style).
 * Returns true if the check passes; writes the error response and returns false if not.
 */
export async function guardRole(req: Request, res: Response, role: Role): Promise<boolean> {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Not authenticated" });
    return false;
  }

  const [roleRow] = await db
    .select({ role: userRolesTable.role, status: userRolesTable.status })
    .from(userRolesTable)
    .where(eq(userRolesTable.userId, req.user!.id));

  if (!roleRow || roleRow.role !== role || roleRow.status !== "approved") {
    res.status(403).json({ error: "Forbidden: insufficient role" });
    return false;
  }

  return true;
}

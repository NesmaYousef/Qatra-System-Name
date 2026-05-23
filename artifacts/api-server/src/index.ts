import app from "./app";
import { logger } from "./lib/logger";
import { db } from "@workspace/db";
import { usersTable, userRolesTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

async function bootstrapAdmin() {
  const firstAdminUserId = process.env["FIRST_ADMIN_USER_ID"];
  if (!firstAdminUserId) return;

  try {
    const [existing] = await db
      .select()
      .from(userRolesTable)
      .where(eq(userRolesTable.role, "admin"))
      .limit(1);
    if (existing) return;

    await db
      .insert(usersTable)
      .values({ id: firstAdminUserId })
      .onConflictDoNothing();

    await db
      .insert(userRolesTable)
      .values({ userId: firstAdminUserId, role: "admin", status: "approved" })
      .onConflictDoUpdate({
        target: userRolesTable.userId,
        set: { role: "admin", status: "approved", updatedAt: new Date() },
      });

    logger.info({ userId: firstAdminUserId }, "Bootstrapped initial admin user");
  } catch (err) {
    logger.warn({ err }, "Admin bootstrap failed — skipping");
  }
}

bootstrapAdmin().then(() => {
  app.listen(port, (err) => {
    if (err) {
      logger.error({ err }, "Error listening on port");
      process.exit(1);
    }

    logger.info({ port }, "Server listening");
  });
});

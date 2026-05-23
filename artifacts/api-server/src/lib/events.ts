import { db } from "@workspace/db";
import { auditLogTable, notificationsTable } from "@workspace/db";

export async function writeAuditLog(opts: {
  actorId: string;
  actorRole?: string;
  action: string;
  entityType: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
}) {
  try {
    await db.insert(auditLogTable).values({
      actorId: opts.actorId,
      actorRole: opts.actorRole ?? null,
      action: opts.action,
      entityType: opts.entityType,
      entityId: opts.entityId ?? null,
      metadata: opts.metadata ?? null,
    });
  } catch {
    // Audit log failures must not block the main response
  }
}

export async function createNotification(opts: {
  userId: string;
  type: "driver_assigned" | "driver_en_route" | "delivery_complete" | "task_assigned" | "order_placed" | "proof_submitted" | "application_approved" | "application_rejected" | "performance_alert" | "task_invitation" | "route_updated";
  message: string;
  entityId?: string;
  entityType?: string;
}) {
  try {
    await db.insert(notificationsTable).values({
      userId: opts.userId,
      type: opts.type,
      message: opts.message,
      entityId: opts.entityId ?? null,
      entityType: opts.entityType ?? null,
    });
  } catch {
    // Notification failures must not block the main response
  }
}

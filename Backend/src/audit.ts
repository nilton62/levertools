import { randomUUID } from "node:crypto";
import type { AppDatabase } from "./db/index.js";
import type { AuthContext } from "./types.js";

export async function audit(
  database: AppDatabase,
  input: {
    workspaceId?: string | null | undefined;
    actorId?: string | null | undefined;
    userId?: string | null | undefined;
    action: string;
    resourceType: string;
    resourceId?: string | null;
    outcome?: "allowed" | "denied" | "error";
    requestId?: string | number | object | undefined;
    ipHash?: string | null | undefined;
    userAgent?: string | null | undefined;
    metadata?: Record<string, unknown>;
  },
) {
  await database.db
    .insertInto("audit_events")
    .values({
      id: randomUUID(),
      workspace_id: input.workspaceId ?? null,
      actor_id: input.actorId ?? input.userId ?? null,
      action: input.action,
      resource_type: input.resourceType,
      resource_id: input.resourceId ?? null,
      outcome: input.outcome ?? "allowed",
      request_id: input.requestId === undefined ? null : String(input.requestId),
      ip_hash: input.ipHash ?? null,
      user_agent: input.userAgent ?? null,
      metadata: input.metadata ?? {},
    })
    .execute();
}

export function auditActor(auth: AuthContext) {
  return { workspaceId: auth.workspaceId, actorId: auth.userId };
}

import { createHmac, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import type { Config } from "../config.js";
import type { AppDatabase } from "../db/index.js";

export type AuthCodePurpose =
  | "email_verification"
  | "password_reset"
  | "email_change"
  | "email_change_verified";

export const AUTH_CODE_TTL_SECONDS: Record<AuthCodePurpose, number> = {
  email_verification: 10 * 60,
  password_reset: 15 * 60,
  email_change: 10 * 60,
  email_change_verified: 15 * 60,
};

export const AUTH_CODE_RESEND_COOLDOWN_SECONDS = 60;
export const AUTH_CODE_MAX_ATTEMPTS = 5;

export function generateAuthCode() {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

export function hashAuthCode(
  config: Config,
  purpose: AuthCodePurpose,
  userId: string,
  code: string,
) {
  return createHmac("sha256", config.SESSION_SECRET)
    .update(`levertools-auth-code:v1:${purpose}:${userId}:${code}`)
    .digest("hex");
}

function codeMatches(
  config: Config,
  purpose: AuthCodePurpose,
  userId: string,
  code: string,
  storedHash: string,
) {
  const expected = Buffer.from(storedHash, "hex");
  const actual = Buffer.from(hashAuthCode(config, purpose, userId, code), "hex");
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export async function issueAuthCodeValue(
  trx: any,
  config: Config,
  input: {
    userId: string;
    purpose: AuthCodePurpose;
    code: string;
    now?: Date;
    maxAttempts?: number;
  },
) {
  const now = input.now ?? new Date();
  const expiresInSeconds = AUTH_CODE_TTL_SECONDS[input.purpose];
  const codeHash = hashAuthCode(config, input.purpose, input.userId, input.code);
  await trx
    .updateTable("auth_codes")
    .set({ consumed_at: now })
    .where("user_id", "=", input.userId)
    .where("purpose", "=", input.purpose)
    .where("consumed_at", "is", null)
    .execute();
  const id = randomUUID();
  await trx
    .insertInto("auth_codes")
    .values({
      id,
      user_id: input.userId,
      purpose: input.purpose,
      code_hash: codeHash,
      expires_at: new Date(now.getTime() + expiresInSeconds * 1000),
      attempts: 0,
      max_attempts: input.maxAttempts ?? AUTH_CODE_MAX_ATTEMPTS,
      created_at: now,
    })
    .execute();
  return { id, expiresAt: new Date(now.getTime() + expiresInSeconds * 1000), expiresInSeconds };
}

export async function issueAuthCode(
  trx: any,
  config: Config,
  input: { userId: string; purpose: AuthCodePurpose; now?: Date },
) {
  const code = generateAuthCode();
  const record = await issueAuthCodeValue(trx, config, { ...input, code });
  return { ...record, code };
}

export async function consumeActiveCodes(
  trx: any,
  userId: string,
  purpose: AuthCodePurpose,
  now = new Date(),
) {
  await trx
    .updateTable("auth_codes")
    .set({ consumed_at: now })
    .where("user_id", "=", userId)
    .where("purpose", "=", purpose)
    .where("consumed_at", "is", null)
    .execute();
}

export async function consumeAllActiveCodes(trx: any, userId: string, now = new Date()) {
  await trx
    .updateTable("auth_codes")
    .set({ consumed_at: now })
    .where("user_id", "=", userId)
    .where("consumed_at", "is", null)
    .execute();
}

export async function verifyAuthCode(
  database: AppDatabase,
  config: Config,
  input: { userId: string; purpose: AuthCodePurpose; code: string; now?: Date },
  onVerified: (trx: any) => Promise<void>,
): Promise<boolean> {
  const now = input.now ?? new Date();
  return database.db.transaction().execute(async (trx) => {
    const row = await trx
      .selectFrom("auth_codes")
      .selectAll()
      .where("user_id", "=", input.userId)
      .where("purpose", "=", input.purpose)
      .where("consumed_at", "is", null)
      .orderBy("created_at", "desc")
      .limit(1)
      .forUpdate()
      .executeTakeFirst();
    if (!row) return false;
    if (new Date(row.expires_at).getTime() <= now.getTime()) {
      await trx
        .updateTable("auth_codes")
        .set({ consumed_at: now })
        .where("id", "=", row.id)
        .execute();
      return false;
    }
    const attempts = Number(row.attempts ?? 0);
    const maxAttempts = Number(row.max_attempts ?? AUTH_CODE_MAX_ATTEMPTS);
    if (attempts >= maxAttempts) {
      await trx
        .updateTable("auth_codes")
        .set({ consumed_at: now })
        .where("id", "=", row.id)
        .execute();
      return false;
    }
    if (!codeMatches(config, input.purpose, input.userId, input.code, row.code_hash)) {
      const nextAttempts = attempts + 1;
      await trx
        .updateTable("auth_codes")
        .set({ attempts: nextAttempts, consumed_at: nextAttempts >= maxAttempts ? now : null })
        .where("id", "=", row.id)
        .execute();
      return false;
    }
    await trx
      .updateTable("auth_codes")
      .set({ consumed_at: now })
      .where("id", "=", row.id)
      .execute();
    await onVerified(trx);
    return true;
  });
}

export async function getCodeCooldownSeconds(
  database: AppDatabase,
  userId: string,
  purpose: AuthCodePurpose,
  now = new Date(),
) {
  const latest = await database.db
    .selectFrom("auth_codes")
    .select("created_at")
    .where("user_id", "=", userId)
    .where("purpose", "=", purpose)
    .orderBy("created_at", "desc")
    .limit(1)
    .executeTakeFirst();
  if (!latest) return 0;
  const elapsed = Math.floor((now.getTime() - new Date(latest.created_at).getTime()) / 1000);
  return Math.max(0, AUTH_CODE_RESEND_COOLDOWN_SECONDS - elapsed);
}

export async function setAuthCodeProviderMessageId(
  database: AppDatabase,
  id: string,
  providerMessageId: string | undefined,
) {
  if (!providerMessageId) return;
  await database.db
    .updateTable("auth_codes")
    .set({ provider_message_id: providerMessageId })
    .where("id", "=", id)
    .execute()
    .catch(() => undefined);
}

export async function deleteAuthCode(database: AppDatabase, id: string) {
  await database.db.deleteFrom("auth_codes").where("id", "=", id).execute().catch(() => undefined);
}

import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { Kysely, PostgresDialect, sql } from "kysely";
import { Pool } from "pg";
import type { Config } from "../config.js";

export type Db = Kysely<any>;

export interface AppDatabase {
  readonly db: Db;
  readonly driver: "pglite" | "postgres";
  exec(sqlText: string): Promise<void>;
  health(): Promise<void>;
  close(): Promise<void>;
}

export async function createDatabase(config: Config): Promise<AppDatabase> {
  if (config.DB_DRIVER === "postgres") {
    const pool = new Pool({
      connectionString: config.DATABASE_URL,
      max: 10,
      statement_timeout: 15_000,
      application_name: "lever-tools-backend",
    });
    const db = new Kysely<any>({ dialect: new PostgresDialect({ pool }) });
    return {
      db,
      driver: "postgres",
      async exec(sqlText) {
        await pool.query(sqlText);
      },
      async health() {
        await sql`select 1`.execute(db);
      },
      async close() {
        await db.destroy();
      },
    };
  }

  if (config.NODE_ENV === "production") {
    throw new Error("PGlite is not allowed in production; configure DATABASE_URL");
  }
  const dataDir = config.PGLITE_DATA_DIR;
  if (dataDir !== "memory://") {
    mkdirSync(dirname(dataDir), { recursive: true });
  }
  const { KyselyPGlite } = await import("kysely-pglite");
  const pglite =
    dataDir === "memory://" ? await KyselyPGlite.create({}) : await KyselyPGlite.create(dataDir);
  const db = new Kysely<any>({ dialect: pglite.dialect });
  return {
    db,
    driver: "pglite",
    async exec(sqlText) {
      await pglite.client.exec(sqlText);
    },
    async health() {
      await sql`select 1`.execute(db);
    },
    async close() {
      await db.destroy();
    },
  };
}

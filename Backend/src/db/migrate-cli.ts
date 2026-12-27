import { config } from "../config.js";
import { createDatabase } from "./index.js";
import { runMigrations } from "./migrate.js";
import { seedDatabase } from "./seed.js";
import { syncSkills } from "./sync-skills.js";

const database = await createDatabase(config);
try {
  await runMigrations(database, console);
  if (config.SEED_DEMO) {
    await seedDatabase(database, console);
  }
  await syncSkills(database, console);
} finally {
  await database.close();
}

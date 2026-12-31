// Captura capturas reales de la app Levertools con Chrome instalado (sin descargar navegador).
// Uso: levantar Front (localhost:5173) + Backend con datos demo y ejecutar `npm run screenshots`.
// Variables: APP_URL (default http://localhost:5173), DEMO_EMAIL, DEMO_PASSWORD, OUT_DIR (default public/screenshots).
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const APP_URL = process.env.APP_URL ?? "http://localhost:5173";
const EMAIL = process.env.DEMO_EMAIL ?? "ana@levertools.test";
const PASSWORD = process.env.DEMO_PASSWORD ?? "lever12345678";
const OUT_DIR = path.resolve(root, process.env.OUT_DIR ?? "public/screenshots");
const RAW_DIR = path.join(root, ".capture");

async function visit(page, route, waitMs = 900) {
  await page.goto(`${APP_URL}${route}`, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(waitMs);
}

async function saveShot(page, name) {
  const png = await page.screenshot({ type: "png" });
  await writeFile(path.join(RAW_DIR, `${name}.png`), png);
  const out = path.join(OUT_DIR, `${name}.webp`);
  await sharp(png).webp({ quality: 84, effort: 5 }).toFile(out);
  console.log(`saved ${path.relative(root, out)}`);
}

await mkdir(OUT_DIR, { recursive: true });
await mkdir(RAW_DIR, { recursive: true });

const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1.5,
  colorScheme: "dark",
  locale: "es-ES",
});
const page = await context.newPage();

// Login con usuario demo
await visit(page, "/login", 600);
await page.locator('input[type="email"]').fill(EMAIL);
await page.locator('input[type="password"]').fill(PASSWORD);
await page.locator('button[type="submit"]').click();
await page.waitForURL("**/dashboard", { timeout: 30000 });
await page.waitForLoadState("networkidle").catch(() => {});
await page.waitForTimeout(1200);

await saveShot(page, "dashboard");

await visit(page, "/funnels", 1000);
await saveShot(page, "funnels");

// Abrir el builder del funnel con landing IA ("Funnels 1 - matcha" en los datos demo) o el primero con enlace.
const namedLink = page.getByRole("link", { name: "Funnels 1 - matcha", exact: true }).first();
const builderLink = (await namedLink.count()) > 0 ? namedLink : page.locator('a[href*="/builder"]').first();
if ((await builderLink.count()) > 0) {
  await builderLink.click();
  await page.waitForURL("**/builder", { timeout: 30000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(3000);
  await saveShot(page, "builder");
} else {
  console.warn("No se encontró ningún funnel con builder link");
}

await visit(page, "/domains", 1000);
await saveShot(page, "domains");

await visit(page, "/integrations", 1000);
await saveShot(page, "integrations");

await browser.close();

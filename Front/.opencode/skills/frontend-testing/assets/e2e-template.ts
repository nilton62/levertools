// Plantilla E2E con Playwright.
// Configura storageState y baseURL en playwright.config.ts.

import { test, expect } from "@playwright/test";

test.describe("checkout", () => {
  test.use({ storageState: "playwright/.auth/user.json" });

  test("cambia al plan Pro", async ({ page }) => {
    await page.goto("/billing");

    await page.getByRole("button", { name: "Cambiar plan" }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Plan Pro" })
      .click();

    await expect(page.getByRole("status")).toHaveText(
      "Plan actualizado",
    );
    await expect(page.getByText("Plan Pro")).toBeVisible();
  });
});

// playwright.config.ts (extracto)
//
// export default defineConfig({
//   use: {
//     baseURL: "http://localhost:3000",
//     trace: "on-first-retry",
//     screenshot: "only-on-failure",
//     video: "retain-on-failure",
//   },
// });

import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PATHS = ["/", "/soccer", "/history", "/awards", "/world"];

test("home and soccer leave the skeleton with matches or an explicit state", async ({ page }) => {
  test.setTimeout(45_000);
  for (const path of ["/", "/soccer"]) {
    const started = Date.now();
    await page.goto(path, { waitUntil: "domcontentloaded" });
    const ready = path === "/"
      ? page.getByRole("heading", { name: "Tonight’s soccer" })
      : page.getByRole("heading", { name: "Soccer" });
    await expect(ready).toBeVisible({ timeout: 8_000 });
    await expect(page.getByText("Loading soccer…")).toHaveCount(0);
    await expect(page.locator("main")).toContainText(/How to watch|Heat Live channel|Scores didn’t load|No soccer on tonight|No upcoming|None are on|Nothing is live/);
    expect(Date.now() - started).toBeLessThan(8_000);
  }
});

for (const path of PATHS) {
  test(`${path} has no WCAG 2.2 AA violations`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto(path, { waitUntil: "domcontentloaded" });
    await expect(page.locator("main#content")).toBeVisible();
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
  });
}

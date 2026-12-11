import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PATHS = ["/", "/soccer", "/history", "/history/vietnam", "/history/vikings", "/history/ww2", "/awards", "/world"];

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

import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("award chips change the on-box list and stay in the URL", async ({ page }) => {
  await page.goto("/awards");
  const count = page.getByTestId("award-count");
  await expect(count).toBeVisible();
  await expect(page.locator("body")).not.toContainText("Not on vSeeBox");
  const initial = (await count.innerText()).trim();

  await page.getByRole("button", { name: "2026", exact: true }).click();
  await expect(page).toHaveURL(/year=2026/);
  await expect(count).not.toHaveText(initial);
  await expect(page.locator("#award-results")).toContainText("2026");

  await page.getByRole("button", { name: "Europe", exact: true }).click();
  await expect(page).toHaveURL(/region=europe/);
  await expect(page).toHaveURL(/year=2026/);

  await page.getByRole("button", { name: "Oscars", exact: true }).click();
  await expect(page).toHaveURL(/body=oscars/);
  await expect(page.locator("#award-results")).toContainText("Nothing on vSeeBox in this filter.");

  await page.getByRole("button", { name: "Clear filters", exact: true }).click();
  await expect(page).toHaveURL(/\/awards$/);

  await page.getByRole("button", { name: "Hollywood", exact: true }).click();
  await expect(page).toHaveURL(/region=hollywood/);
  const hollywood = (await count.innerText()).trim();
  await page.getByRole("button", { name: "Oscars", exact: true }).click();
  await expect(page).toHaveURL(/body=oscars/);
  await expect(count).not.toHaveText(hollywood);

  await page.getByRole("button", { name: "Clear filters", exact: true }).click();
  await page.getByRole("button", { name: "Nominations", exact: true }).click();
  await expect(page).toHaveURL(/result=nominee/);
  await page.getByRole("button", { name: "Winners in 4K", exact: true }).click();
  await expect(page).toHaveURL(/cross=4k/);
  await page.getByRole("button", { name: "Cannes and Oscars", exact: true }).click();
  await expect(page).toHaveURL(/cross=cannes-oscars/);
  await expect(page.locator("body")).not.toContainText("Not on vSeeBox");
});

test("the home awards mix can switch to a year without a full reload", async ({ page }) => {
  await page.goto("/");
  const rail = page.getByTestId("home-awards");
  await expect(rail.getByRole("radio", { name: "Mix", exact: true })).toHaveAttribute("aria-checked", "true");
  await expect(rail).not.toContainText("Release year");
  await expect(rail).not.toContainText("Ceremony ");
  await expect(rail).toContainText(/· \d+ wins?/);
  await rail.getByRole("radio", { name: "2026", exact: true }).click();
  await expect(page).toHaveURL(/awards=2026/);
  await expect(rail.getByRole("radio", { name: "2026", exact: true })).toHaveAttribute("aria-checked", "true");
  const predictions = rail.getByRole("radio", { name: "2027 Oscar predictions" });
  await expect(predictions).toBeVisible();
  await predictions.click();
  await expect(page).toHaveURL(/awards=predictions/);
  await expect(predictions).toHaveAttribute("aria-checked", "true");
  await expect(rail.getByRole("heading", { name: "2027 Oscar predictions" })).toBeVisible();
  await expect(page.locator("body")).not.toContainText("Not on vSeeBox");
});

test("a film card preview opens from hover or the details button and passes axe", async ({ page }, testInfo) => {
  test.setTimeout(60_000);
  await page.goto("/awards", { waitUntil: "domcontentloaded" });
  const card = page.locator("#award-results article").first();
  await expect(card).toBeVisible();
  const preview = page.getByTestId("film-preview");
  if (testInfo.project.name === "desktop") {
    await expect(card.getByRole("button", { name: /Details for/ })).toHaveCount(0);
    await card.hover();
    await expect(preview).toBeVisible();
    await expect(preview).toContainText("English Wikipedia");
    const hoverResults = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(hoverResults.violations, JSON.stringify(hoverResults.violations, null, 2)).toEqual([]);
    await page.keyboard.press("Escape");
    await expect(preview).toBeHidden();
    await card.locator("a").first().focus();
    await expect(preview).toBeVisible();
    await page.keyboard.press("Escape");
    return;
  }
  const session = await page.context().newCDPSession(page);
  await session.send("Emulation.setEmulatedMedia", {
    features: [
      { name: "hover", value: "none" },
      { name: "pointer", value: "coarse" },
    ],
  });
  await card.getByRole("button", { name: /Details for/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("English Wikipedia");
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

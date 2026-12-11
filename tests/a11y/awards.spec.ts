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
  await expect(rail).toContainText("Ceremony 2026");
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

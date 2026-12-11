import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

type Director = { slug: string; wikipedia?: { extract?: string }; filmIds?: string[] };

function personPath(): string {
  const doc = JSON.parse(readFileSync("data/people/people.json", "utf8")) as { directors: Director[] };
  const director = doc.directors.find((item) => item.wikipedia?.extract && (item.filmIds?.length || 0) > 0);
  if (!director) throw new Error("people.json has no director with a Wikipedia lead");
  return `/person/${director.slug}`;
}

const PATHS = [
  "/",
  "/soccer",
  "/history",
  "/awards",
  "/awards/oscars-2027",
  "/world",
  "/live",
  "/directors",
  "/film/coda-2021",
  "/film/the-hand-of-god-2021",
  "/show/the-boys-2019",
  "/new",
  personPath(),
];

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
    test.setTimeout(120_000);
    await page.goto(path, { waitUntil: "domcontentloaded" });
    await expect(page.locator("main#content")).toBeVisible();
    await expect(page.locator("body")).not.toContainText("Not on vSeeBox");
    await expect(page.locator("body")).not.toContainText("Not checked");
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
  });
}

test("a title card hover preview is reachable and Escape dismisses it", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "the preview opens for a fine pointer");
  test.setTimeout(60_000);
  await page.goto("/directors", { waitUntil: "domcontentloaded" });
  const card = page.getByTestId("title-card").first();
  await expect(card).toBeVisible();
  await card.hover();
  const preview = page.getByTestId("title-preview");
  await expect(preview).toBeVisible();
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(preview).toBeHidden();
});

test("a trailer stays a thumbnail until the play button is used", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto("/film/the-hand-of-god-2021", { waitUntil: "domcontentloaded" });
  await expect(page.locator("iframe")).toHaveCount(0);
  const button = page.getByRole("button", { name: "Play trailer for The Hand of God" });
  await expect(button).toBeVisible();
  await expect(button.locator("img")).toHaveAttribute("src", /i\.ytimg\.com\/vi\/[A-Za-z0-9_-]{11}\/hqdefault\.jpg/);
  await button.click();
  const frame = page.locator("iframe");
  await expect(frame).toHaveCount(1);
  await expect(frame).toHaveAttribute("title", "Trailer for The Hand of God");
  await expect(frame).toHaveAttribute("src", /youtube-nocookie\.com\/embed\/[A-Za-z0-9_-]{11}\?autoplay=1&cc_load_policy=1$/);
  await expect(page.getByRole("link", { name: "Open on YouTube" })).toHaveAttribute("href", /youtube\.com\/watch\?v=[A-Za-z0-9_-]{11}$/);
});

test("a title without a verified trailer links to a YouTube search", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto("/show/the-boys-2019", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { level: 1, name: "The Boys" })).toBeVisible();
  const link = page.getByRole("link", { name: "Search trailer on YouTube" });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("href", "https://www.youtube.com/results?search_query=The%20Boys%202019%20trailer");
  await expect(page.locator("iframe")).toHaveCount(0);
});

test("clicking a title card opens its detail page", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto("/directors", { waitUntil: "domcontentloaded" });
  const card = page.getByTestId("title-card").first();
  await card.click();
  await expect(page).toHaveURL(/\/(film|show)\//);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

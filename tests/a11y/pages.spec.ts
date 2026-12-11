import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

type Director = { slug: string; wikipedia?: { extract?: string }; filmIds?: string[] };

function personPath(): string {
  const doc = JSON.parse(readFileSync("data/people/people.json", "utf8")) as { directors: Director[] };
  const director = doc.directors.find((item) => item.wikipedia?.extract && (item.filmIds?.length || 0) > 0);
  if (!director) throw new Error("people.json has no director with a Wikipedia lead");
  return `/person/${director.slug}`;
}

function readJson(rel: string) {
  return JSON.parse(readFileSync(rel, "utf8"));
}

function appRoutes(dir = "app", prefix = ""): string[] {
  const routes: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) {
      const segment = name.startsWith("(") && name.endsWith(")") ? "" : `/${name}`;
      routes.push(...appRoutes(full, `${prefix}${segment}`));
      continue;
    }
    if (name === "page.tsx") routes.push(prefix || "/");
  }
  return routes;
}

function samplePaths(): string[] {
  const graph = readJson("data/graph/graph.json") as {
    eras: { id: string }[];
    eraTags: { eraId: string }[];
    places: { id: string; level: string }[];
    geoTags: { placeId: string }[];
  };
  const era = graph.eras.find((item) => graph.eraTags.some((tag) => tag.eraId === item.id));
  const place = graph.places.find((item) => item.level === "country" && graph.geoTags.some((tag) => tag.placeId === item.id));
  const match = (readJson("data/catalog/matches.json") as { matches: { onVsee?: boolean; type?: string; slug?: string }[] }).matches.find(
    (row) => row.onVsee && (row.type === "movie" || row.type === "show") && row.slug,
  );
  if (!era || !place || !match?.type || !match.slug) throw new Error("the catalog has no era, country, or title to scan");
  return [
    "/",
    "/soccer",
    "/history",
    `/history/${era.id}`,
    "/awards",
    "/awards/oscars-2027",
    "/world",
    `/world/${encodeURIComponent(place.id)}`,
    "/live",
    "/directors",
    "/movies",
    "/shows",
    "/sports",
    "/ask",
    "/new",
    "/film/coda-2021",
    "/film/the-hand-of-god-2021",
    "/show/the-boys-2019",
    `/title/${match.type}/${match.slug}`,
    personPath(),
  ];
}

const PATHS = samplePaths();

test("the accessibility scan visits every route", () => {
  for (const route of appRoutes()) {
    const pattern = new RegExp(`^${route.replace(/\[[^\]]+\]/g, "[^/]+")}$`);
    assertCovered(route, PATHS.some((sample) => pattern.test(sample)));
  }
});

function assertCovered(route: string, covered: boolean) {
  if (!covered) throw new Error(`${route} is not in the accessibility scan`);
}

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

import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import test from "node:test";

function walk(dir: string): string[] {
  const files: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) files.push(...walk(full));
    else if (name.endsWith(".ts") || name.endsWith(".tsx")) files.push(full);
  }
  return files;
}

test("the interface never says a title is off the box or still unchecked", () => {
  const root = new URL("..", import.meta.url);
  for (const folder of ["app", "components"]) {
    for (const file of walk(new URL(folder, root).pathname)) {
      const text = readFileSync(file, "utf8");
      assert.equal(text.includes("Not on vSeeBox"), false, file);
      assert.equal(text.includes("Not checked"), false, file);
    }
  }
});

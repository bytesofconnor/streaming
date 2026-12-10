/**
 * Household seam. v1 is one personal site.
 * A later Convex `households` table can replace this constant
 * without changing the resolve or catalog modules.
 */
export const household = {
  id: "owner",
  name: "Connor",
  mode: "single-owner" as const,
};

export function currentHousehold() {
  return household;
}

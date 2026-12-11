/** Update the query string without a Next.js navigation or a scroll jump. */
export function replaceShallow(url: string) {
  const current = window.history.state;
  const state = current && typeof current === "object" ? { ...current, __NA: true } : { __NA: true };
  window.history.replaceState(state, "", url);
}

import Link from "next/link";

const TABS = [
  { href: "/", label: "Home" },
  { href: "/live", label: "Live" },
  { href: "/soccer", label: "Soccer" },
  { href: "/awards", label: "Awards" },
  { href: "/directors", label: "Directors" },
  { href: "/history", label: "History" },
  { href: "/world", label: "World" },
];

function current(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function NavLinks({ place, pathname }: { place: "header" | "bar"; pathname: string }) {
  if (place === "header") {
    return (
      <nav aria-label="Sections" className="hidden min-w-0 lg:block">
        <ul className="flex flex-wrap items-center justify-end gap-1">
          {TABS.map((tab) => {
            const active = current(pathname, tab.href);
            return (
              <li key={tab.href}>
                <Link
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex min-h-12 items-center rounded-full px-3 text-lg xl:px-4 ${active ? "bg-[#f0b45a] font-semibold text-[#1a140c]" : "text-[#f6f1e7]"}`}
                >
                  {tab.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    );
  }
  return (
    <nav aria-label="Sections" className="fixed inset-x-0 bottom-0 z-30 border-t border-[#8a7d6c] bg-[#0e0d0b] lg:hidden">
      <ul className="mx-auto flex w-full max-w-[1720px] gap-1 overflow-x-auto px-1 py-1">
        {TABS.filter((tab) => tab.href !== "/world" && tab.href !== "/directors").map((tab) => {
          const active = current(pathname, tab.href);
          return (
            <li key={tab.href} className="shrink-0 flex-1">
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-12 items-center justify-center px-2 text-center text-base leading-tight ${active ? "font-semibold text-[#f0b45a] underline decoration-2 underline-offset-8" : "text-[#f6f1e7]"}`}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

import Link from "next/link";

const TABS = [
  { href: "/", label: "Home" },
  { href: "/live", label: "Live" },
  { href: "/soccer", label: "Soccer" },
  { href: "/awards", label: "Awards" },
  { href: "/directors", label: "Directors" },
  { href: "/history", label: "History" },
];

export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto min-h-screen w-full max-w-lg pb-24 lg:max-w-6xl">
      <a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-30 focus:rounded focus:bg-[#f6f1e7] focus:px-3 focus:py-2 focus:text-[#1a140c]">
        Skip to content
      </a>
      <header className="flex items-end justify-between px-4 pt-5 pb-2">
        <Link href="/" className="leading-none">
          <p className="text-lg tracking-wide text-[#f6f1e7]">Stream City</p>
        </Link>
        <Link href="/world" className="inline-flex min-h-11 items-center text-base text-[#f0b45a]">
          World
        </Link>
      </header>
      <main id="content" className="px-4">{children}</main>
      <nav aria-label="Sections" className="fixed inset-x-0 bottom-0 z-20 border-t border-[#2e2a24] bg-[#0e0d0b]">
        <ul className="mx-auto flex max-w-lg gap-1 overflow-x-auto px-2 py-1 text-base text-[#f6f1e7] lg:max-w-6xl">
          {TABS.map((tab) => (
            <li key={tab.href} className="shrink-0">
              <Link href={tab.href} className="flex min-h-11 items-center justify-center px-3">
                {tab.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

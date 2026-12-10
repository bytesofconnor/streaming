import Link from "next/link";

const TABS = [
  { href: "/", label: "Home" },
  { href: "/live", label: "Live" },
  { href: "/football", label: "Football" },
  { href: "/awards", label: "Awards" },
  { href: "/history", label: "History" },
];

export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto min-h-screen w-full max-w-lg pb-24">
      <header className="flex items-end justify-between px-4 pt-5 pb-2">
        <Link href="/" className="leading-none">
          <p className="text-[11px] tracking-[0.22em] text-[#b4a898] uppercase">vSeeBox</p>
          <p className="font-[family-name:var(--font-fraunces)] text-2xl text-[#f6f1e7]">Remote</p>
        </Link>
        <Link href="/world" className="text-sm text-[#f0b45a]">
          World
        </Link>
      </header>
      <main className="px-4">{children}</main>
      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-[#2e2a24] bg-[#0e0d0b]/95 backdrop-blur">
        <ul className="mx-auto flex max-w-lg justify-between px-2 py-2 text-[11px] tracking-wide text-[#b4a898]">
          {TABS.map((tab) => (
            <li key={tab.href}>
              <Link href={tab.href} className="block px-2 py-2">
                {tab.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

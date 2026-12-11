import Link from "next/link";
import { Suspense } from "react";
import { NavLinks } from "./NavLinks";
import { RemoteFocus } from "./RemoteFocus";
import { SiteNav } from "./SiteNav";

export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <RemoteFocus />
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-[#f6f1e7] focus:px-4 focus:py-3 focus:text-base focus:text-[#1a140c]"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-30 border-b border-[#8a7d6c] bg-[#0e0d0b]">
        <div className="mx-auto flex w-full min-w-0 max-w-[1720px] items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-12 xl:px-16">
          <Link href="/" className="inline-flex min-h-12 shrink-0 items-center font-[family-name:var(--font-fraunces)] text-2xl tracking-wide lg:text-3xl xl:text-4xl">
            Stream City
          </Link>
          <Suspense fallback={<NavLinks place="header" pathname="" />}>
            <SiteNav place="header" />
          </Suspense>
          <nav aria-label="More" className="flex items-center gap-3 lg:hidden">
            <Link href="/directors" className="inline-flex min-h-12 items-center text-base text-[#f0b45a] underline decoration-2 underline-offset-4">
              Directors
            </Link>
            <Link href="/world" className="inline-flex min-h-12 items-center text-base text-[#f0b45a] underline decoration-2 underline-offset-4">
              World
            </Link>
          </nav>
        </div>
      </header>
      <div className="mx-auto w-full min-w-0 max-w-[1720px] overflow-x-clip px-4 py-5 sm:px-6 lg:px-12 lg:py-8 xl:px-16">
        <main id="content" className="min-w-0 pb-28 lg:pb-12">
          {children}
        </main>
      </div>
      <Suspense fallback={<NavLinks place="bar" pathname="" />}>
        <SiteNav place="bar" />
      </Suspense>
    </div>
  );
}

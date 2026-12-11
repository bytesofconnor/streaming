"use client";

import { usePathname } from "next/navigation";
import { NavLinks } from "./NavLinks";

export function SiteNav({ place }: { place: "header" | "bar" }) {
  return <NavLinks place={place} pathname={usePathname()} />;
}

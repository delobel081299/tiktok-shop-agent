"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LEGAL_DOCS } from "@/lib/legal";
import classes from "./legal.module.css";

export function LegalNav() {
  const pathname = usePathname();
  return (
    <nav className={classes.nav} aria-label="Documents légaux">
      {LEGAL_DOCS.map((d) => (
        <Link key={d.href} href={d.href} className={classes.navLink} aria-current={pathname === d.href ? "page" : undefined}>
          {d.label}
        </Link>
      ))}
    </nav>
  );
}

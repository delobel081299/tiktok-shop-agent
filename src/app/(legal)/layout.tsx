import Link from "next/link";
import { CookieSettingsButton } from "@/components/cookie-consent";
import { Logo } from "@/components/logo";
import { COMPANY, LEGAL_DOCS } from "@/lib/legal";
import { LegalNav } from "./legal-nav";
import classes from "./legal.module.css";

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={classes.page}>
      <header className={classes.top}>
        <Link href="/" className={classes.home} aria-label="ShopAgent, retour à l’application">
          <Logo />
        </Link>
        <Link href="/" className={classes.open}>
          Ouvrir ShopAgent
        </Link>
      </header>
      <div className={classes.body}>
        <LegalNav />
        <main className={classes.doc}>{children}</main>
      </div>
      <footer className={classes.foot}>
        <span>
          © {new Date().getFullYear()} {COMPANY.legalName ?? "ShopAgent"}
        </span>
        <div className={classes.footLinks}>
          {LEGAL_DOCS.map((d) => (
            <Link key={d.href} href={d.href}>
              {d.label}
            </Link>
          ))}
          <CookieSettingsButton className={classes.footButton} />
        </div>
      </footer>
    </div>
  );
}

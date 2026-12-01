import Link from "next/link";
import { Stack, Text } from "@mantine/core";
import { Logo } from "@/components/logo";
import classes from "./auth.module.css";

const STEPS = ["Invité", "Accepté", "Échantillon", "Vidéo", "Ventes"];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={classes.shell}>
      <aside className={classes.brand}>
        <Logo inverted />
        <Stack gap={36}>
          <div className={classes.statement}>Vos créateurs TikTok Shop, de l’invitation à la vente.</div>
          <div className={classes.steps} aria-hidden>
            {STEPS.map((s, i) => (
              <div key={s} className={classes.step} data-last={i === STEPS.length - 1 || undefined}>
                <span className={classes.bar} />
                {s}
              </div>
            ))}
          </div>
          <ul className={classes.points}>
            <li>Trouvez les créateurs français qui vendent déjà dans votre catégorie, notés produit par produit.</li>
            <li>Invitez-les avec un message écrit pour chacun, que vous relisez avant l’envoi.</li>
            <li>L’agent relance, suit échantillons, vidéos et commandes, et vous dit chaque lundi où investir.</li>
          </ul>
        </Stack>
        <Text size="xs" c="var(--app-rail-muted)">
          Données hébergées dans l’Union européenne, conformes au RGPD.
        </Text>
      </aside>
      <main className={classes.formSide}>
        <div className={classes.form}>{children}</div>
        <nav className={classes.legal} aria-label="Informations légales">
          <Link href="/conditions">Conditions</Link>
          <Link href="/confidentialite">Confidentialité</Link>
          <Link href="/mentions-legales">Mentions légales</Link>
        </nav>
      </main>
    </div>
  );
}

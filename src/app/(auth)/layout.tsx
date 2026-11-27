import { Box, Group, Stack, Text } from "@mantine/core";
import { ChartLineUp, MagnifyingGlass, PaperPlaneTilt } from "@phosphor-icons/react/ssr";
import { Logo } from "@/components/logo";
import classes from "./auth.module.css";

const points = [
  { icon: MagnifyingGlass, text: "Trouvez les créateurs français qui vendent vraiment dans votre catégorie, scorés par l’IA." },
  { icon: PaperPlaneTilt, text: "Invitez-les en masse avec un message personnalisé pour chacun, validé par vous." },
  { icon: ChartLineUp, text: "Suivez échantillons, vidéos et ventes. L’agent relance et vous dit où investir." },
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={classes.shell}>
      <aside className={classes.brand}>
        <Logo inverted />
        <Stack gap={36}>
          <div className={classes.brandTitle}>L’agent d’affiliation TikTok Shop des marques françaises.</div>
          <Stack gap="lg">
            {points.map((p) => (
              <div key={p.text} className={classes.point}>
                <span className={classes.pointIcon}>
                  <p.icon size={16} weight="bold" />
                </span>
                <span>{p.text}</span>
              </div>
            ))}
          </Stack>
        </Stack>
        <Group gap={6}>
          <Text size="xs" c="rgba(255,255,255,0.55)">
            Données hébergées dans l’UE · Conforme RGPD
          </Text>
        </Group>
      </aside>
      <main className={classes.formSide}>
        <Box className={classes.form}>{children}</Box>
      </main>
    </div>
  );
}

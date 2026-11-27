"use client";

import {
  ActionIcon,
  AppShell,
  Avatar,
  Badge,
  Burger,
  Group,
  Kbd,
  Menu,
  NavLink,
  ScrollArea,
  Stack,
  Text,
  Tooltip,
  UnstyledButton,
  useComputedColorScheme,
  useMantineColorScheme,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { Spotlight, spotlight, type SpotlightActionData } from "@mantine/spotlight";
import {
  CaretUpDown,
  ChartLineUp,
  Check,
  GearSix,
  Kanban,
  MagnifyingGlass,
  Moon,
  PaperPlaneTilt,
  Plus,
  SignOut,
  Sparkle,
  Storefront,
  Sun,
  UsersFour,
  UsersThree,
} from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { Logo } from "./logo";
import classes from "./app-frame.module.css";

const NAV = [
  { href: "/tableau-de-bord", label: "Tableau de bord", icon: ChartLineUp },
  { href: "/createurs", label: "Créateurs", icon: UsersThree },
  { href: "/campagnes", label: "Campagnes", icon: PaperPlaneTilt },
  { href: "/pipeline", label: "Pipeline", icon: Kanban },
  { href: "/recommandations", label: "Recommandations", icon: Sparkle },
];
const SETTINGS = [
  { href: "/boutique", label: "Boutique", icon: Storefront },
  { href: "/equipe", label: "Équipe", icon: UsersFour },
  { href: "/parametres", label: "Paramètres", icon: GearSix },
];

const ROLE_LABEL: Record<string, string> = { owner: "Propriétaire", admin: "Admin", member: "Membre" };

export interface AppFrameProps {
  orgId: string;
  orgName: string;
  role: string;
  user: { name: string; email: string; image?: string | null };
  orgs: { id: string; name: string; role: string }[];
  shop: { name: string; provider: string } | null;
  children: React.ReactNode;
}

export function AppFrame({ orgId, orgName, role, user, orgs, shop, children }: AppFrameProps) {
  const [opened, { toggle, close }] = useDisclosure();
  const pathname = usePathname();
  const router = useRouter();
  const { setColorScheme } = useMantineColorScheme();
  const scheme = useComputedColorScheme("light");

  const actions: SpotlightActionData[] = [
    ...[...NAV, ...SETTINGS].map((n) => ({ id: n.href, label: n.label, leftSection: <n.icon size={18} />, onClick: () => router.push(n.href) })),
    { id: "new-campaign", label: "Nouvelle campagne", description: "Inviter des créateurs", leftSection: <Plus size={18} />, onClick: () => router.push("/campagnes/nouvelle") },
    { id: "invite", label: "Inviter un collègue", leftSection: <UsersFour size={18} />, onClick: () => router.push("/equipe") },
  ];

  async function switchOrg(id: string) {
    await authClient.organization.setActive({ organizationId: id });
    router.push("/tableau-de-bord");
    router.refresh();
  }

  const link = (n: (typeof NAV)[number]) => (
    <NavLink
      key={n.href}
      component={Link}
      href={n.href}
      label={n.label}
      leftSection={<n.icon size={18} weight={pathname.startsWith(n.href) ? "fill" : "regular"} />}
      active={pathname.startsWith(n.href)}
      className={classes.link}
      onClick={close}
    />
  );

  return (
    <AppShell
      header={{ height: 56, collapsed: false }}
      navbar={{ width: 248, breakpoint: "sm", collapsed: { mobile: !opened } }}
      padding={0}
      classNames={{ navbar: classes.navbar, header: classes.header, main: classes.main }}
    >
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between" wrap="nowrap">
          <Group gap="sm" wrap="nowrap">
            <Burger opened={opened} onClick={toggle} hiddenFrom="sm" size="sm" aria-label="Menu" />
            <Link href="/tableau-de-bord" style={{ textDecoration: "none", color: "inherit" }}>
              <Logo size="md" />
            </Link>
          </Group>
          <Group gap="xs" wrap="nowrap">
            <UnstyledButton onClick={spotlight.open} visibleFrom="sm" aria-label="Rechercher">
              <Group gap={8} px={12} py={6} style={{ border: "1px solid var(--app-border)", borderRadius: 10, background: "var(--app-surface-muted)" }}>
                <MagnifyingGlass size={15} />
                <Text size="sm" c="dimmed" w={160}>
                  Aller à…
                </Text>
                <Kbd size="xs">⌘ K</Kbd>
              </Group>
            </UnstyledButton>
            {shop ? (
              <Tooltip label={shop.provider === "mock" ? "Boutique de démonstration (client TikTok simulé)" : "Boutique TikTok Shop connectée"}>
                <Badge component={Link} href="/boutique" variant="dot" color={shop.provider === "mock" ? "coral" : "mint"} size="lg" style={{ cursor: "pointer" }} visibleFrom="xs">
                  {shop.name}
                  {shop.provider === "mock" ? " · démo" : ""}
                </Badge>
              </Tooltip>
            ) : (
              <Badge component={Link} href="/boutique" variant="outline" color="gray" size="lg" style={{ cursor: "pointer" }}>
                Boutique non connectée
              </Badge>
            )}
            <ActionIcon size="lg" onClick={() => setColorScheme(scheme === "dark" ? "light" : "dark")} aria-label="Changer de thème">
              {scheme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </ActionIcon>
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="sm">
        <AppShell.Section>
          <Menu width={232} position="bottom-start" shadow="md">
            <Menu.Target>
              <UnstyledButton className={classes.orgButton}>
                <Group gap="sm" wrap="nowrap">
                  <Avatar size={32} radius="md" color="ink" variant="filled">
                    {orgName.slice(0, 2).toUpperCase()}
                  </Avatar>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <Text size="sm" fw={620} truncate>
                      {orgName}
                    </Text>
                    <Text size="xs" c="dimmed">
                      {ROLE_LABEL[role] ?? role}
                    </Text>
                  </div>
                  <CaretUpDown size={16} />
                </Group>
              </UnstyledButton>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Label>Vos marques</Menu.Label>
              {orgs.map((o) => (
                <Menu.Item key={o.id} onClick={() => o.id !== orgId && switchOrg(o.id)} rightSection={o.id === orgId ? <Check size={14} /> : null}>
                  {o.name}
                </Menu.Item>
              ))}
              <Menu.Divider />
              <Menu.Item leftSection={<Plus size={14} />} component={Link} href="/bienvenue?nouvelle=1">
                Créer une autre marque
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </AppShell.Section>

        <AppShell.Section grow component={ScrollArea} mt="sm">
          <Stack gap={2}>{NAV.map(link)}</Stack>
          <div className={classes.section}>Réglages</div>
          <Stack gap={2}>{SETTINGS.map(link)}</Stack>
        </AppShell.Section>

        <AppShell.Section>
          <Menu width={232} position="top-start" shadow="md">
            <Menu.Target>
              <UnstyledButton className={classes.userButton}>
                <Group gap="sm" wrap="nowrap">
                  <Avatar src={user.image} size={32} radius="xl" color="coral">
                    {user.name.slice(0, 1).toUpperCase()}
                  </Avatar>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <Text size="sm" fw={560} truncate>
                      {user.name}
                    </Text>
                    <Text size="xs" c="dimmed" truncate>
                      {user.email}
                    </Text>
                  </div>
                </Group>
              </UnstyledButton>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Item leftSection={<GearSix size={14} />} component={Link} href="/parametres?onglet=securite">
                Sécurité du compte
              </Menu.Item>
              <Menu.Item
                color="coral"
                leftSection={<SignOut size={14} />}
                onClick={async () => {
                  await authClient.signOut();
                  router.push("/connexion");
                  router.refresh();
                }}
              >
                Se déconnecter
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </AppShell.Section>
      </AppShell.Navbar>

      <AppShell.Main>
        <div className={classes.content}>{children}</div>
      </AppShell.Main>

      <Spotlight
        actions={actions}
        shortcut={["mod + K"]}
        nothingFound="Aucun résultat"
        highlightQuery
        searchProps={{ leftSection: <MagnifyingGlass size={18} />, placeholder: "Rechercher une page ou une action…" }}
      />
    </AppShell>
  );
}

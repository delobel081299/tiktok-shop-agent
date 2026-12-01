"use client";

import { ActionIcon, AppShell, Avatar, Burger, Group, Menu, NavLink, ScrollArea, Stack, Text, Tooltip, UnstyledButton, useComputedColorScheme, useMantineColorScheme } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { Spotlight, spotlight, type SpotlightActionData } from "@mantine/spotlight";
import {
  CaretUpDown,
  ChartLineUp,
  Check,
  GearSix,
  Kanban,
  ListChecks,
  MagnifyingGlass,
  Moon,
  PaperPlaneTilt,
  Plus,
  SignOut,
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
  { href: "/recommandations", label: "Recommandations", icon: ListChecks },
];
const SETTINGS = [
  { href: "/boutique", label: "Boutique", icon: Storefront },
  { href: "/equipe", label: "Équipe", icon: UsersFour },
  { href: "/parametres", label: "Paramètres", icon: GearSix },
];

const ROLE_LABEL: Record<string, string> = { owner: "Propriétaire", admin: "Administrateur", member: "Membre" };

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

  const link = (n: (typeof NAV)[number]) => {
    const active = pathname.startsWith(n.href);
    return (
      <NavLink
        key={n.href}
        component={Link}
        href={n.href}
        label={n.label}
        leftSection={<n.icon size={18} weight={active ? "bold" : "regular"} className={classes.linkIcon} />}
        active={active}
        className={classes.link}
        onClick={close}
      />
    );
  };

  return (
    <AppShell
      header={{ height: { base: 52, md: 0 } }}
      navbar={{ width: 236, breakpoint: "md", collapsed: { mobile: !opened } }}
      padding={0}
      classNames={{ navbar: classes.navbar, header: classes.header, main: classes.main }}
    >
      <AppShell.Header hiddenFrom="md">
        <Group h="100%" px="md" gap="sm" wrap="nowrap">
          <Burger opened={opened} onClick={toggle} size="sm" color="var(--app-rail-text)" aria-label="Ouvrir le menu" />
          <Logo inverted size="sm" />
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="sm">
        <AppShell.Section>
          <Group justify="space-between" px={6} pt={6} pb={14} visibleFrom="md">
            <Logo inverted />
          </Group>
          <Menu width={228} position="bottom-start">
            <Menu.Target>
              <UnstyledButton className={classes.railButton}>
                <Group gap="sm" wrap="nowrap">
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <Text size="sm" fw={600} truncate c="#ffffff">
                      {orgName}
                    </Text>
                    <Text className={classes.meta}>{ROLE_LABEL[role] ?? role}</Text>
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
          <UnstyledButton className={classes.search} onClick={spotlight.open} mt="sm" aria-label="Rechercher une page ou une action">
            <Group gap={8} wrap="nowrap">
              <MagnifyingGlass size={15} />
              <span style={{ flex: 1 }}>Rechercher</span>
              <span className={classes.kbd}>⌘K</span>
            </Group>
          </UnstyledButton>
        </AppShell.Section>

        <AppShell.Section grow component={ScrollArea} mt="md">
          <Stack gap={2}>{NAV.map(link)}</Stack>
          <div className={classes.rule} />
          <Stack gap={2}>{SETTINGS.map(link)}</Stack>
        </AppShell.Section>

        <AppShell.Section>
          <Text className={classes.meta} px={10} pb={10}>
            {shop ? `Boutique : ${shop.name}${shop.provider === "mock" ? " (démonstration)" : ""}` : "Aucune boutique connectée"}
          </Text>
          <Group gap={4} wrap="nowrap">
            <Menu width={228} position="top-start">
              <Menu.Target>
                <UnstyledButton className={classes.railButton} style={{ flex: 1, minWidth: 0 }}>
                  <Group gap="sm" wrap="nowrap">
                    <Avatar src={user.image} size={28} radius="xl" color="sapin" variant="filled">
                      {user.name.slice(0, 1).toUpperCase()}
                    </Avatar>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <Text size="sm" fw={500} truncate c="#ffffff">
                        {user.name}
                      </Text>
                      <Text className={classes.meta} truncate>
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
                  color="brique"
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
            <Tooltip label={scheme === "dark" ? "Thème clair" : "Thème sombre"}>
              <ActionIcon size={36} color="var(--app-rail-text)" onClick={() => setColorScheme(scheme === "dark" ? "light" : "dark")} aria-label="Changer de thème">
                {/* Both icons ship in the HTML; CSS on data-mantine-color-scheme picks one, so SSR and hydration agree. */}
                <Sun size={18} className={classes.sunIcon} />
                <Moon size={18} className={classes.moonIcon} />
              </ActionIcon>
            </Tooltip>
          </Group>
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
        searchProps={{ leftSection: <MagnifyingGlass size={18} />, placeholder: "Aller à une page ou lancer une action" }}
      />
    </AppShell>
  );
}

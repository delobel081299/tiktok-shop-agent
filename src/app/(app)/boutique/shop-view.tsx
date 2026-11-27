"use client";

import { Alert, Avatar, Badge, Button, Card, Group, Stack, Text, ThemeIcon, Title } from "@mantine/core";
import { modals } from "@mantine/modals";
import { ArrowsClockwise, CheckCircle, LinkBreak, Plugs, Storefront, WarningCircle } from "@phosphor-icons/react";
import { DataTable } from "mantine-datatable";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { formatDateTime, formatEuros, formatNumber } from "@/components/format";
import { notifyError, unwrap } from "@/components/notify";
import { connectShopAction, disconnectShopAction, syncCatalogAction } from "../_actions";

interface Props {
  shop: { name: string; provider: string; region: string; lastSyncedAt: string | null; connectedAt: string; lastError: string | null } | null;
  products: { id: string; title: string; category: string; priceCents: number; stock: number; imageUrl: string | null; status: string }[];
  canManage: boolean;
  flash: string | null;
}

export function ShopView({ shop, products, canManage, flash }: Props) {
  const router = useRouter();
  const [connecting, setConnecting] = useState(false);
  const [syncing, startSync] = useTransition();

  async function connect() {
    setConnecting(true);
    const res = await connectShopAction(undefined);
    if (!res.ok) {
      setConnecting(false);
      return notifyError(res.error);
    }
    window.location.href = res.data;
  }

  return (
    <Stack gap="lg">
      {flash === "connected" && (
        <Alert color="mint" variant="light" icon={<CheckCircle size={20} />} title="Boutique connectée">
          Votre catalogue est synchronisé. Étape suivante : trouver des créateurs pour vos produits.
          <Button size="xs" mt="sm" display="block" onClick={() => router.push("/createurs")}>
            Découvrir des créateurs
          </Button>
        </Alert>
      )}
      {flash === "welcome" && !shop && (
        <Alert color="ink" variant="light" title="Votre marque est créée 🎉">
          Connectez maintenant votre boutique TikTok Shop. Vous pouvez aussi inviter votre équipe depuis la page Équipe.
        </Alert>
      )}
      {flash && flash !== "connected" && flash !== "welcome" && (
        <Alert color="coral" variant="light" icon={<WarningCircle size={20} />}>
          {flash}
        </Alert>
      )}

      {!shop ? (
        <Card padding="xl">
          <Group align="flex-start" wrap="nowrap" gap="lg">
            <ThemeIcon size={52} radius="lg" variant="light" color="ink">
              <Storefront size={28} />
            </ThemeIcon>
            <Stack gap="sm" style={{ flex: 1 }}>
              <Title order={3}>Connectez votre boutique</Title>
              <Text c="dimmed" size="sm" maw={620}>
                Vous allez être redirigé vers TikTok Shop pour autoriser ShopAgent (lecture du catalogue, affiliation et messagerie créateurs). Vos accès sont chiffrés et
                révocables à tout moment.
              </Text>
              <Group>
                <Button leftSection={<Plugs size={18} />} onClick={connect} loading={connecting} disabled={!canManage}>
                  Connecter TikTok Shop
                </Button>
                {!canManage && (
                  <Text size="xs" c="dimmed">
                    Seuls les propriétaires et administrateurs peuvent connecter la boutique.
                  </Text>
                )}
              </Group>
            </Stack>
          </Group>
        </Card>
      ) : (
        <Card>
          <Group justify="space-between" wrap="wrap" gap="md">
            <Group gap="md" wrap="nowrap">
              <ThemeIcon size={48} radius="lg" variant="light" color={shop.provider === "mock" ? "coral" : "mint"}>
                <Storefront size={26} />
              </ThemeIcon>
              <div>
                <Group gap="xs">
                  <Title order={3}>{shop.name}</Title>
                  <Badge color={shop.provider === "mock" ? "coral" : "mint"}>{shop.provider === "mock" ? "Démonstration" : "Connectée"}</Badge>
                  <Badge color="gray" variant="outline">
                    {shop.region}
                  </Badge>
                </Group>
                <Text size="sm" c="dimmed">
                  Connectée le {formatDateTime(shop.connectedAt)} · Dernière synchro : {shop.lastSyncedAt ? formatDateTime(shop.lastSyncedAt) : "jamais"}
                </Text>
                {shop.lastError && (
                  <Text size="sm" c="coral">
                    {shop.lastError}
                  </Text>
                )}
              </div>
            </Group>
            <Group gap="sm">
              <Button
                variant="default"
                leftSection={<ArrowsClockwise size={16} />}
                loading={syncing}
                onClick={() =>
                  startSync(async () => {
                    const r = unwrap(await syncCatalogAction(undefined));
                    if (r) unwrap({ ok: true, data: null }, `${r.count} produits synchronisés`);
                  })
                }
              >
                Synchroniser le catalogue
              </Button>
              {canManage && (
                <Button
                  variant="subtle"
                  color="coral"
                  leftSection={<LinkBreak size={16} />}
                  onClick={() =>
                    modals.openConfirmModal({
                      title: "Déconnecter la boutique ?",
                      children: <Text size="sm">Les synchronisations et relances s’arrêteront. Vos données restent disponibles et vous pourrez reconnecter la boutique.</Text>,
                      labels: { confirm: "Déconnecter", cancel: "Annuler" },
                      confirmProps: { color: "coral" },
                      onConfirm: async () => {
                        unwrap(await disconnectShopAction(undefined), "Boutique déconnectée");
                        router.refresh();
                      },
                    })
                  }
                >
                  Déconnecter
                </Button>
              )}
            </Group>
          </Group>
        </Card>
      )}

      {shop && (
        <Card padding={0}>
          <Group justify="space-between" p="lg" pb="sm">
            <div>
              <Title order={3}>Catalogue</Title>
              <Text size="sm" c="dimmed">
                {products.length} produits actifs
              </Text>
            </div>
          </Group>
          <DataTable
            minHeight={160}
            highlightOnHover
            noRecordsText="Aucun produit synchronisé"
            records={products}
            columns={[
              {
                accessor: "title",
                title: "Produit",
                render: (p) => (
                  <Group gap="sm" wrap="nowrap">
                    <Avatar src={p.imageUrl} radius="md" size={36} />
                    <Text size="sm" fw={560}>
                      {p.title}
                    </Text>
                  </Group>
                ),
              },
              { accessor: "category", title: "Catégorie", render: (p) => <Badge color="gray">{p.category}</Badge> },
              { accessor: "priceCents", title: "Prix", textAlign: "right", render: (p) => formatEuros(p.priceCents) },
              { accessor: "stock", title: "Stock", textAlign: "right", render: (p) => formatNumber(p.stock) },
            ]}
          />
        </Card>
      )}
    </Stack>
  );
}

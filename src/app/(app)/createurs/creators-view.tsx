"use client";

import {
  Affix,
  Alert,
  Badge,
  Button,
  Card,
  Group,
  Modal,
  MultiSelect,
  NumberInput,
  Paper,
  SegmentedControl,
  Select,
  Slider,
  Stack,
  Text,
  TextInput,
  Transition,
} from "@mantine/core";
import { useForm } from "@mantine/form";
import { useDebouncedCallback, useDisclosure } from "@mantine/hooks";
import { ArrowsClockwise, Funnel, MagnifyingGlass, PaperPlaneTilt, Sparkle, Storefront } from "@phosphor-icons/react";
import { DataTable, type DataTableSortStatus } from "mantine-datatable";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { CreatorCell } from "@/components/creator-cell";
import { formatCompact, formatEurosCompact, formatPercent } from "@/components/format";
import { notifySuccess, unwrap } from "@/components/notify";
import { ScoreBadge } from "@/components/score-badge";
import { CATEGORIES } from "@/server/domain/categories";
import { discoverCreatorsAction, pollBatchesAction, scoreCreatorsAction } from "../_actions";

export interface CreatorRow {
  id: string;
  handle: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string | null;
  followerCount: number;
  categories: string[];
  gmv30dCents: number;
  avgViews: number;
  engagementRate: number;
  franceShare: number | null;
  femaleShare: number | null;
  score: number | null;
  scoreExplanation: string | null;
  scoreStrengths: string[] | null;
  scoreRisks: string[] | null;
  scoreSource: "ai" | "heuristic" | null;
}

interface Props {
  hasShop: boolean;
  aiEnabled: boolean;
  totalCached: number;
  pendingBatches: number;
  products: { value: string; label: string; category: string }[];
  productId: string | null;
  filters: { cat: string[]; q: string; gmv: string; min: string; max: string; score: string };
  creators: CreatorRow[];
}

const PAGE_SIZE = 25;

export function CreatorsView({ hasShop, aiEnabled, totalCached, pendingBatches, products, productId, filters, creators }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [selected, setSelected] = useState<CreatorRow[]>([]);
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<DataTableSortStatus<CreatorRow>>({ columnAccessor: productId ? "score" : "gmv30dCents", direction: "desc" });
  const [discoverOpened, discover] = useDisclosure(totalCached === 0 && hasShop);
  const [scoring, startScoring] = useTransition();
  const [polling, startPolling] = useTransition();
  const [q, setQ] = useState(filters.q);

  const setParam = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) (v ? next.set(k, v) : next.delete(k));
    setPage(1);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };
  const debouncedQ = useDebouncedCallback((v: string) => setParam({ q: v || null }), 350);

  const sorted = useMemo(() => {
    const dir = sort.direction === "asc" ? 1 : -1;
    const key = sort.columnAccessor as keyof CreatorRow;
    return [...creators].sort((a, b) => {
      const av = (a[key] ?? -1) as number;
      const bv = (b[key] ?? -1) as number;
      return av === bv ? 0 : av > bv ? dir : -dir;
    });
  }, [creators, sort]);
  const records = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const unscored = creators.filter((c) => c.score === null).length;
  const product = products.find((p) => p.value === productId);

  if (!hasShop) {
    return (
      <Alert color="ink" variant="light" icon={<Storefront size={20} />} title="Connectez d’abord votre boutique">
        La recherche de créateurs passe par l’API affiliation de TikTok Shop.{" "}
        <Button component={Link} href="/boutique" size="xs" ml="sm">
          Connecter la boutique
        </Button>
      </Alert>
    );
  }

  return (
    <Stack gap="md">
      <Card padding="md">
        <Group gap="sm" align="flex-end" wrap="wrap">
          <Select
            label="Scorer pour le produit"
            data={products}
            value={productId}
            onChange={(v) => setParam({ produit: v })}
            w={280}
            searchable
            nothingFoundMessage="Aucun produit"
          />
          <MultiSelect
            label="Catégories"
            placeholder="Toutes"
            data={[...CATEGORIES]}
            defaultValue={filters.cat}
            onChange={(v) => setParam({ cat: v.join(",") || null })}
            w={260}
            clearable
            maxValues={4}
          />
          <TextInput
            label="Recherche"
            placeholder="Pseudo, bio…"
            leftSection={<MagnifyingGlass size={16} />}
            value={q}
            onChange={(e) => {
              setQ(e.currentTarget.value);
              debouncedQ(e.currentTarget.value);
            }}
            w={200}
          />
          <NumberInput label="GMV 30 j min. (€)" defaultValue={filters.gmv} onBlur={(e) => setParam({ gmv: e.currentTarget.value.replace(/\D/g, "") || null })} w={150} min={0} thousandSeparator=" " />
          <Select
            label="Taille"
            data={[
              { value: "", label: "Toutes" },
              { value: "0-50000", label: "< 50 k abonnés" },
              { value: "50000-300000", label: "50 k – 300 k" },
              { value: "300000-100000000", label: "> 300 k" },
            ]}
            value={filters.min || filters.max ? `${filters.min || 0}-${filters.max || 100000000}` : ""}
            onChange={(v) => {
              const [min, max] = (v ?? "").split("-");
              setParam({ min: min && min !== "0" ? min : null, max: max ?? null });
            }}
            w={160}
          />
          {productId && (
            <Select
              label="Score min."
              data={[
                { value: "", label: "Tous" },
                { value: "55", label: "≥ 55 (bon)" },
                { value: "75", label: "≥ 75 (excellent)" },
              ]}
              value={filters.score}
              onChange={(v) => setParam({ score: v || null })}
              w={140}
            />
          )}
          <Group gap="xs" ml="auto">
            <Button variant="default" leftSection={<Funnel size={16} />} onClick={discover.open}>
              Rechercher sur TikTok Shop
            </Button>
            <Button
              leftSection={<Sparkle size={16} weight="fill" />}
              variant="gradient"
              disabled={!productId || creators.length === 0}
              loading={scoring}
              onClick={() =>
                startScoring(async () => {
                  const r = unwrap(await scoreCreatorsAction({ productId: productId!, creatorIds: creators.map((c) => c.id) }));
                  if (!r) return;
                  notifySuccess(
                    r.mode === "batch"
                      ? `${r.pending} créateurs envoyés à l’IA en traitement par lot (moins cher). Les scores provisoires seront remplacés dans quelques minutes.`
                      : `${r.scored} créateurs scorés pour « ${product?.label} »`,
                  );
                })
              }
            >
              {unscored > 0 ? `Scorer ${unscored === creators.length ? "" : `${unscored} `}avec l’IA` : "Rescorer avec l’IA"}
            </Button>
          </Group>
        </Group>
        {!aiEnabled && (
          <Text size="xs" c="dimmed" mt="sm">
            Mode sans clé IA : les scores et explications sont calculés par le moteur heuristique. Ajoutez ANTHROPIC_API_KEY pour l’analyse IA.
          </Text>
        )}
        {pendingBatches > 0 && (
          <Group gap="xs" mt="sm">
            <Badge color="ink" variant="dot">
              {pendingBatches} lot{pendingBatches > 1 ? "s" : ""} IA en cours
            </Badge>
            <Button
              size="compact-xs"
              variant="subtle"
              leftSection={<ArrowsClockwise size={12} />}
              loading={polling}
              onClick={() =>
                startPolling(async () => {
                  const r = unwrap(await pollBatchesAction(undefined));
                  if (r) notifySuccess(r.finished ? "Scores IA mis à jour" : "Toujours en cours de traitement");
                })
              }
            >
              Actualiser
            </Button>
          </Group>
        )}
      </Card>

      <Card padding={0}>
        <DataTable<CreatorRow>
          minHeight={240}
          highlightOnHover
          verticalSpacing="sm"
          records={records}
          totalRecords={sorted.length}
          recordsPerPage={PAGE_SIZE}
          page={page}
          onPageChange={setPage}
          paginationText={({ from, to, totalRecords }) => `${from}–${to} sur ${totalRecords}`}
          sortStatus={sort}
          onSortStatusChange={setSort}
          selectedRecords={selected}
          onSelectedRecordsChange={setSelected}
          noRecordsText={totalCached === 0 ? "Lancez une recherche sur TikTok Shop pour trouver des créateurs" : "Aucun créateur ne correspond à ces filtres"}
          columns={[
            {
              accessor: "handle",
              title: "Créateur",
              render: (c) => <CreatorCell handle={c.handle} displayName={c.displayName} avatarUrl={c.avatarUrl} sub={c.bio ?? c.displayName} />,
            },
            {
              accessor: "categories",
              title: "Univers",
              render: (c) => (
                <Group gap={4}>
                  {c.categories.slice(0, 2).map((cat) => (
                    <Badge key={cat} color="gray" size="sm">
                      {cat}
                    </Badge>
                  ))}
                </Group>
              ),
            },
            { accessor: "followerCount", title: "Abonnés", sortable: true, textAlign: "right", render: (c) => formatCompact(c.followerCount) },
            { accessor: "gmv30dCents", title: "GMV 30 j", sortable: true, textAlign: "right", render: (c) => (c.gmv30dCents ? formatEurosCompact(c.gmv30dCents) : "—") },
            { accessor: "engagementRate", title: "Engagement", sortable: true, textAlign: "right", render: (c) => formatPercent(c.engagementRate) },
            {
              accessor: "franceShare",
              title: "Audience FR",
              sortable: true,
              textAlign: "right",
              render: (c) => (c.franceShare === null ? "—" : formatPercent(c.franceShare, 0)),
            },
            {
              accessor: "score",
              title: product ? "Score" : "Score",
              sortable: true,
              textAlign: "center",
              render: (c) => <ScoreBadge score={c.score} explanation={c.scoreExplanation} strengths={c.scoreStrengths} risks={c.scoreRisks} source={c.scoreSource} />,
            },
          ]}
        />
      </Card>

      <Affix position={{ bottom: 24, left: 0, right: 0 }} zIndex={150} style={{ display: "flex", justifyContent: "center", pointerEvents: "none" }}>
        <Transition transition="slide-up" mounted={selected.length > 0}>
          {(styles) => (
            <Paper shadow="lg" p="sm" px="md" withBorder style={{ ...styles, pointerEvents: "auto" }}>
              <Group gap="md">
                <Text size="sm" fw={560}>
                  {selected.length} créateur{selected.length > 1 ? "s" : ""} sélectionné{selected.length > 1 ? "s" : ""}
                </Text>
                <Button variant="subtle" size="xs" color="gray" onClick={() => setSelected([])}>
                  Désélectionner
                </Button>
                <Button
                  size="sm"
                  leftSection={<PaperPlaneTilt size={16} />}
                  onClick={() => {
                    sessionStorage.setItem("shopagent:new-campaign", JSON.stringify({ productId, creatorIds: selected.map((c) => c.id) }));
                    router.push("/campagnes/nouvelle");
                  }}
                >
                  Créer une campagne
                </Button>
              </Group>
            </Paper>
          )}
        </Transition>
      </Affix>

      <DiscoverModal opened={discoverOpened} onClose={discover.close} defaultCategory={product?.category} />
    </Stack>
  );
}

function DiscoverModal({ opened, onClose, defaultCategory }: { opened: boolean; onClose: () => void; defaultCategory?: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const form = useForm({
    initialValues: {
      categories: defaultCategory ? [defaultCategory] : ([] as string[]),
      keywords: "",
      minGmvEuros: 0 as number | string,
      size: "all",
      audienceGender: "all",
      minFranceShare: 60,
    },
  });
  return (
    <Modal opened={opened} onClose={onClose} title={<Text fw={640}>Rechercher des créateurs sur TikTok Shop</Text>} size="lg">
      <form
        onSubmit={form.onSubmit(async (v) => {
          setLoading(true);
          const [min, max] = v.size === "all" ? [undefined, undefined] : v.size.split("-").map(Number);
          const r = unwrap(
            await discoverCreatorsAction({
              categories: v.categories as (typeof CATEGORIES)[number][],
              keywords: v.keywords || undefined,
              minGmvEuros: Number(v.minGmvEuros) || undefined,
              minFollowers: min,
              maxFollowers: max,
              audienceGender: v.audienceGender === "all" ? undefined : (v.audienceGender as "female" | "male"),
              minFranceShare: v.minFranceShare / 100,
            }),
          );
          setLoading(false);
          if (!r) return;
          notifySuccess(`${r.count} créateurs trouvés et ajoutés à votre liste`);
          onClose();
          router.refresh();
        })}
      >
        <Stack gap="md">
          <MultiSelect label="Catégories" placeholder="Toutes les catégories" data={[...CATEGORIES]} maxValues={4} {...form.getInputProps("categories")} />
          <TextInput label="Mots-clés" placeholder="ex. skincare, routine, vegan" {...form.getInputProps("keywords")} />
          <Group grow>
            <NumberInput label="GMV 30 jours minimum" suffix=" €" min={0} step={500} thousandSeparator=" " {...form.getInputProps("minGmvEuros")} />
            <Select
              label="Taille de compte"
              data={[
                { value: "all", label: "Toutes" },
                { value: "1000-50000", label: "Micro (< 50 k)" },
                { value: "50000-300000", label: "Intermédiaire (50–300 k)" },
                { value: "300000-100000000", label: "Macro (> 300 k)" },
              ]}
              {...form.getInputProps("size")}
            />
          </Group>
          <div>
            <Text size="sm" fw={500} mb={6}>
              Audience
            </Text>
            <SegmentedControl
              fullWidth
              data={[
                { value: "all", label: "Mixte" },
                { value: "female", label: "Majorité femmes" },
                { value: "male", label: "Majorité hommes" },
              ]}
              {...form.getInputProps("audienceGender")}
            />
          </div>
          <div>
            <Text size="sm" fw={500}>
              Part d’audience en France : au moins {form.values.minFranceShare} %
            </Text>
            <Slider min={0} max={95} step={5} mt="xs" label={(v) => `${v} %`} {...form.getInputProps("minFranceShare")} />
          </div>
          <Group justify="flex-end" mt="sm">
            <Button variant="default" onClick={onClose}>
              Annuler
            </Button>
            <Button type="submit" loading={loading} leftSection={<MagnifyingGlass size={16} />}>
              Rechercher
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}

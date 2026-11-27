"use client";

import { Alert, Button, Card, Grid, Group, MultiSelect, NumberInput, SegmentedControl, Stack, Switch, Text, Textarea, TextInput, Title } from "@mantine/core";
import { DatePickerInput } from "@mantine/dates";
import { schemaResolver, useForm } from "@mantine/form";
import { Sparkle } from "@phosphor-icons/react";
import dayjs from "dayjs";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { formatCompact } from "@/components/format";
import { unwrap } from "@/components/notify";
import { createCampaignAction } from "../../_actions";

const schema = z.object({
  name: z.string().trim().min(3, "Donnez un nom d’au moins 3 caractères").max(80, "80 caractères maximum"),
  productIds: z.array(z.string()).min(1, "Choisissez au moins un produit").max(10),
  creatorIds: z.array(z.string()).min(1, "Sélectionnez au moins un créateur").max(500),
  commissionPercent: z.number({ error: "Indiquez une commission" }).min(1, "1 % minimum").max(80, "80 % maximum"),
  brief: z.string().max(1000, "1 000 caractères maximum"),
  tone: z.enum(["chaleureux", "professionnel", "décontracté"]),
  offerFreeSample: z.boolean(),
  followUpAfterDays: z.number().int().min(1).max(14),
  maxFollowUps: z.number().int().min(0).max(5),
  endsAt: z.string().nullable(),
});
type Values = z.infer<typeof schema>;

interface Props {
  aiEnabled: boolean;
  defaultCommissionPercent: number;
  products: { value: string; label: string }[];
  creators: { id: string; handle: string; followerCount: number }[];
  scores: { creatorId: string; productId: string; score: number }[];
}

export function NewCampaignForm({ aiEnabled, defaultCommissionPercent, products, creators, scores }: Props) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const form = useForm<Values>({
    mode: "controlled",
    initialValues: {
      name: `Campagne ${dayjs().format("MMMM YYYY")}`,
      productIds: products[0] ? [products[0].value] : [],
      creatorIds: [],
      commissionPercent: defaultCommissionPercent,
      brief: "",
      tone: "chaleureux",
      offerFreeSample: true,
      followUpAfterDays: 3,
      maxFollowUps: 2,
      endsAt: dayjs().add(60, "day").format("YYYY-MM-DD"),
    },
    validate: schemaResolver(schema, { sync: true }),
  });

  // Pre-selection coming from the Créateurs page.
  useEffect(() => {
    const raw = sessionStorage.getItem("shopagent:new-campaign");
    if (!raw) return;
    sessionStorage.removeItem("shopagent:new-campaign");
    const pre = JSON.parse(raw) as { productId: string | null; creatorIds: string[] };
    if (pre.productId) form.setFieldValue("productIds", [pre.productId]);
    form.setFieldValue("creatorIds", pre.creatorIds.filter((id) => creators.some((c) => c.id === id)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const primary = form.values.productIds[0];
  const scoreOf = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of scores) if (s.productId === primary) m.set(s.creatorId, s.score);
    return m;
  }, [scores, primary]);
  const creatorOptions = useMemo(
    () =>
      [...creators]
        .sort((a, b) => (scoreOf.get(b.id) ?? -1) - (scoreOf.get(a.id) ?? -1))
        .map((c) => ({ value: c.id, label: `@${c.handle} · ${scoreOf.has(c.id) ? `score ${scoreOf.get(c.id)}` : "non scoré"} · ${formatCompact(c.followerCount)} abonnés` })),
    [creators, scoreOf],
  );

  function pickTop(n: number, min = 55) {
    const ids = [...creators]
      .filter((c) => (scoreOf.get(c.id) ?? 0) >= min)
      .sort((a, b) => (scoreOf.get(b.id) ?? 0) - (scoreOf.get(a.id) ?? 0))
      .slice(0, n)
      .map((c) => c.id);
    form.setFieldValue("creatorIds", ids);
  }

  if (products.length === 0) {
    return (
      <Alert color="ink" variant="light" title="Aucun produit">
        Connectez votre boutique et synchronisez le catalogue avant de créer une campagne.{" "}
        <Button component={Link} href="/boutique" size="xs" ml="sm">
          Aller à la boutique
        </Button>
      </Alert>
    );
  }

  return (
    <form
      onSubmit={form.onSubmit(async (v) => {
        setSubmitting(true);
        const res = unwrap(
          await createCampaignAction({
            ...v,
            brief: v.brief || null,
            endsAt: v.endsAt ? dayjs(v.endsAt).endOf("day").toDate() : null,
          }),
          "Campagne créée : les messages sont prêts à être relus",
        );
        setSubmitting(false);
        if (res) router.push(`/campagnes/${res.id}`);
      })}
    >
      <Grid gap="lg">
        <Grid.Col span={{ base: 12, md: 7 }}>
          <Stack gap="lg">
            <Card>
              <Title order={3} mb="md">
                L’offre
              </Title>
              <Stack gap="md">
                <TextInput label="Nom interne" {...form.getInputProps("name")} />
                <MultiSelect label="Produits à promouvoir" data={products} searchable maxValues={10} {...form.getInputProps("productIds")} />
                <Group grow align="flex-start">
                  <NumberInput label="Commission créateur" suffix=" %" min={1} max={80} decimalScale={1} {...form.getInputProps("commissionPercent")} />
                  <DatePickerInput label="Fin de la collaboration" valueFormat="D MMMM YYYY" clearable minDate={dayjs().add(1, "day").format("YYYY-MM-DD")} {...form.getInputProps("endsAt")} />
                </Group>
                <Switch label="Échantillon gratuit offert" description="Augmente fortement le taux d’acceptation et de publication." {...form.getInputProps("offerFreeSample", { type: "checkbox" })} />
              </Stack>
            </Card>
            <Card>
              <Title order={3} mb="md">
                Le message
              </Title>
              <Stack gap="md">
                <div>
                  <Text size="sm" fw={500} mb={6}>
                    Ton
                  </Text>
                  <SegmentedControl
                    fullWidth
                    data={[
                      { value: "chaleureux", label: "Chaleureux" },
                      { value: "professionnel", label: "Professionnel" },
                      { value: "décontracté", label: "Décontracté (tutoiement)" },
                    ]}
                    {...form.getInputProps("tone")}
                  />
                </div>
                <Textarea
                  label="Brief pour l’IA (facultatif)"
                  description="Angle de la campagne, arguments clés, ce qu’il faut éviter…"
                  placeholder="Lancement de notre sérum vitamine C, insister sur la formule clean et made in France."
                  autosize
                  minRows={3}
                  {...form.getInputProps("brief")}
                />
              </Stack>
            </Card>
          </Stack>
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 5 }}>
          <Stack gap="lg">
            <Card>
              <Title order={3} mb={4}>
                Les créateurs
              </Title>
              <Text size="sm" c="dimmed" mb="md">
                Triés par score pour le premier produit sélectionné.
              </Text>
              <Stack gap="sm">
                <Group gap="xs">
                  <Button size="xs" variant="light" onClick={() => pickTop(10)}>
                    10 meilleurs
                  </Button>
                  <Button size="xs" variant="light" onClick={() => pickTop(25)}>
                    25 meilleurs
                  </Button>
                  <Button size="xs" variant="light" onClick={() => pickTop(50, 40)}>
                    50 meilleurs
                  </Button>
                  <Button size="xs" variant="subtle" color="gray" onClick={() => form.setFieldValue("creatorIds", [])}>
                    Vider
                  </Button>
                </Group>
                <MultiSelect
                  placeholder={creators.length ? "Rechercher un créateur…" : "Aucun créateur : lancez une recherche dans l’onglet Créateurs"}
                  data={creatorOptions}
                  searchable
                  maxDropdownHeight={280}
                  hidePickedOptions
                  {...form.getInputProps("creatorIds")}
                />
                <Text size="sm" fw={560}>
                  {form.values.creatorIds.length} créateur{form.values.creatorIds.length > 1 ? "s" : ""} sélectionné{form.values.creatorIds.length > 1 ? "s" : ""}
                </Text>
              </Stack>
            </Card>
            <Card>
              <Title order={3} mb="md">
                Relances automatiques
              </Title>
              <Group grow>
                <NumberInput label="Relancer après" suffix=" jours" min={1} max={14} {...form.getInputProps("followUpAfterDays")} />
                <NumberInput label="Nombre de relances" min={0} max={5} {...form.getInputProps("maxFollowUps")} />
              </Group>
              <Text size="xs" c="dimmed" mt="sm">
                Sans réponse après la dernière relance, l’invitation passe en « Sans réponse ». Les créateurs qui ont reçu l’échantillon sont relancés pour la vidéo à J+7 et J+14.
              </Text>
            </Card>
            <Button type="submit" size="md" loading={submitting} leftSection={<Sparkle size={18} weight="fill" />}>
              {aiEnabled ? "Générer les messages avec l’IA" : "Générer les messages"}
            </Button>
          </Stack>
        </Grid.Col>
      </Grid>
    </form>
  );
}

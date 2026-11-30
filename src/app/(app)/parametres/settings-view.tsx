"use client";

import {
  Alert,
  Anchor,
  Badge,
  Button,
  Card,
  Code,
  CopyButton,
  Group,
  Modal,
  NumberInput,
  PasswordInput,
  PinInput,
  SimpleGrid,
  Stack,
  Switch,
  Tabs,
  Text,
  Textarea,
  TextInput,
  Title,
} from "@mantine/core";
import { schemaResolver, useForm } from "@mantine/form";
import { modals } from "@mantine/modals";
import { CreditCard, Database, DownloadSimple, Fingerprint, Key, ShieldCheck, Storefront, Trash, Warning } from "@phosphor-icons/react";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import QRCode from "react-qr-code";
import { z } from "zod";
import { formatDate } from "@/components/format";
import { done, notifyError, notifySuccess } from "@/components/notify";
import { authClient, authErrorMessage } from "@/lib/auth-client";
import { deleteOrganizationAction, updateBrandNameAction, updateSettingsAction } from "../_actions";

interface Props {
  tab: string;
  orgName: string;
  role: string;
  canEditBrand: boolean;
  canExport: boolean;
  canDelete: boolean;
  hasPassword: boolean;
  twoFactorEnabled: boolean;
  settings: { brandDescription: string; brandVoice: string; defaultCommissionPercent: number; weeklyReportEnabled: boolean; plan: string; trialEndsAt: string | null };
}

export function SettingsView(p: Props) {
  const router = useRouter();
  const pathname = usePathname();
  return (
    <Tabs value={p.tab} onChange={(v) => router.replace(`${pathname}?onglet=${v}`, { scroll: false })} keepMounted={false} variant="pills" radius="md">
      <Tabs.List mb="lg">
        <Tabs.Tab value="marque" leftSection={<Storefront size={16} />}>
          Marque
        </Tabs.Tab>
        <Tabs.Tab value="securite" leftSection={<ShieldCheck size={16} />}>
          Sécurité
        </Tabs.Tab>
        <Tabs.Tab value="donnees" leftSection={<Database size={16} />}>
          Données & RGPD
        </Tabs.Tab>
        <Tabs.Tab value="abonnement" leftSection={<CreditCard size={16} />}>
          Abonnement
        </Tabs.Tab>
      </Tabs.List>
      <Tabs.Panel value="marque">
        <BrandSettings {...p} />
      </Tabs.Panel>
      <Tabs.Panel value="securite">
        <SecuritySettings hasPassword={p.hasPassword} twoFactorEnabled={p.twoFactorEnabled} />
      </Tabs.Panel>
      <Tabs.Panel value="donnees">
        <DataSettings orgName={p.orgName} canExport={p.canExport} canDelete={p.canDelete} />
      </Tabs.Panel>
      <Tabs.Panel value="abonnement">
        <Card maw={640}>
          <Group justify="space-between">
            <div>
              <Title order={2} size="h3">Abonnement</Title>
              <Text size="sm" c="dimmed">
                Offre {p.settings.plan === "trial" ? "d’essai" : p.settings.plan}
                {p.settings.trialEndsAt ? ` jusqu’au ${formatDate(p.settings.trialEndsAt)}` : ""}
              </Text>
            </div>
            <Badge size="lg">Essai</Badge>
          </Group>
          <Alert mt="md" variant="light" color="sapin">
            La facturation (99 à 149 € par mois) arrive bientôt : vous serez prévenu avant la fin de l’essai.
          </Alert>
        </Card>
      </Tabs.Panel>
    </Tabs>
  );
}

const brandSchema = z.object({
  name: z.string().trim().min(2, "Nom trop court").max(60),
  brandDescription: z.string().max(500, "500 caractères maximum"),
  brandVoice: z.string().max(300, "300 caractères maximum"),
  defaultCommissionPercent: z.number().min(1).max(80),
  weeklyReportEnabled: z.boolean(),
});

function BrandSettings({ orgName, settings, canEditBrand }: Props) {
  const [saving, setSaving] = useState(false);
  const router = useRouter();
  const form = useForm({
    mode: "uncontrolled",
    initialValues: { name: orgName, ...settings },
    validate: schemaResolver(brandSchema, { sync: true }),
  });
  return (
    <Card maw={720}>
      <form
        onSubmit={form.onSubmit(async (v) => {
          setSaving(true);
          const okName = v.name !== orgName ? done(await updateBrandNameAction(v.name)) : true;
          const ok = done(
            await updateSettingsAction({
              brandDescription: v.brandDescription || null,
              brandVoice: v.brandVoice || null,
              defaultCommissionPercent: v.defaultCommissionPercent,
              weeklyReportEnabled: v.weeklyReportEnabled,
            }),
          );
          setSaving(false);
          if (ok && okName) {
            notifySuccess("Réglages enregistrés");
            router.refresh();
          }
        })}
      >
        <Stack gap="md">
          <TextInput label="Nom de la marque" disabled={!canEditBrand} key={form.key("name")} {...form.getInputProps("name")} />
          <Textarea
            label="Présentation de la marque"
            description="Utilisée par l’IA pour le scoring et les messages."
            placeholder="Cosmétiques naturels fabriqués en Provence, engagés pour une beauté simple et efficace."
            autosize
            minRows={2}
            disabled={!canEditBrand}
            key={form.key("brandDescription")}
            {...form.getInputProps("brandDescription")}
          />
          <Textarea
            label="Voix de marque"
            description="Comment votre marque s’adresse aux créateurs."
            placeholder="Chaleureuse, directe, jamais condescendante. On parle de résultats concrets."
            autosize
            minRows={2}
            disabled={!canEditBrand}
            key={form.key("brandVoice")}
            {...form.getInputProps("brandVoice")}
          />
          <NumberInput label="Commission par défaut" suffix=" %" min={1} max={80} w={220} disabled={!canEditBrand} key={form.key("defaultCommissionPercent")} {...form.getInputProps("defaultCommissionPercent")} />
          <Switch
            label="Rapport hebdomadaire par e-mail"
            description="Chaque lundi à 7 h, aux propriétaires et administrateurs."
            disabled={!canEditBrand}
            key={form.key("weeklyReportEnabled")}
            {...form.getInputProps("weeklyReportEnabled", { type: "checkbox" })}
          />
          {canEditBrand && (
            <Group justify="flex-end">
              <Button type="submit" loading={saving}>
                Enregistrer
              </Button>
            </Group>
          )}
        </Stack>
      </form>
    </Card>
  );
}

function SecuritySettings({ hasPassword, twoFactorEnabled }: { hasPassword: boolean; twoFactorEnabled: boolean }) {
  const router = useRouter();
  const [enrolling, setEnrolling] = useState<{ totpURI: string; backupCodes: string[] } | null>(null);
  const [password, setPassword] = useState("");
  const [askPassword, setAskPassword] = useState<"enable" | "disable" | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const passkeys = authClient.useListPasskeys();

  async function confirmPassword() {
    setBusy(true);
    if (askPassword === "enable") {
      const { data, error } = await authClient.twoFactor.enable({ password });
      setBusy(false);
      if (error || !data) return notifyError(authErrorMessage(error));
      if (data.method !== "totp") return notifyError("Méthode de double authentification inattendue.");
      setEnrolling({ totpURI: data.totpURI, backupCodes: data.backupCodes });
    } else {
      const { error } = await authClient.twoFactor.disable({ password });
      setBusy(false);
      if (error) return notifyError(authErrorMessage(error));
      notifySuccess("Double authentification désactivée");
      router.refresh();
    }
    setAskPassword(null);
    setPassword("");
  }

  return (
    <Stack gap="lg" maw={760}>
      <Card>
        <Group justify="space-between" align="flex-start" wrap="wrap">
          <div>
            <Group gap="xs">
              <Title order={2} size="h3">Double authentification (TOTP)</Title>
              <Badge color={twoFactorEnabled ? "sapin" : "gray"}>{twoFactorEnabled ? "Activée" : "Désactivée"}</Badge>
            </Group>
            <Text size="sm" c="dimmed" mt={4} maw={480}>
              Un code à 6 chiffres depuis une application (Google Authenticator, 1Password…) est demandé à chaque connexion.
            </Text>
          </div>
          {hasPassword ? (
            <Button variant={twoFactorEnabled ? "default" : "filled"} color={twoFactorEnabled ? "brique" : undefined} onClick={() => setAskPassword(twoFactorEnabled ? "disable" : "enable")}>
              {twoFactorEnabled ? "Désactiver" : "Activer"}
            </Button>
          ) : (
            <Text size="xs" c="dimmed" maw={240}>
              Définissez d’abord un mot de passe (via « Mot de passe oublié ») pour activer la double authentification.
            </Text>
          )}
        </Group>
      </Card>

      <Card>
        <Group justify="space-between" align="flex-start" wrap="wrap">
          <div>
            <Title order={2} size="h3">Clés d’accès (passkeys)</Title>
            <Text size="sm" c="dimmed" mt={4} maw={480}>
              Connectez-vous avec Face ID, Touch ID, Windows Hello ou une clé de sécurité, sans mot de passe.
            </Text>
          </div>
          <Button
            leftSection={<Fingerprint size={16} />}
            variant="light"
            onClick={async () => {
              const res = await authClient.passkey.addPasskey({ name: `Clé ajoutée le ${new Date().toLocaleDateString("fr-FR")}` });
              if (res && "error" in res && res.error) return notifyError(authErrorMessage(res.error));
              notifySuccess("Clé d’accès ajoutée");
              passkeys.refetch?.();
            }}
          >
            Ajouter une clé
          </Button>
        </Group>
        <Stack gap="xs" mt="md">
          {(passkeys.data ?? []).map((k) => (
            <Group key={k.id} justify="space-between" p="xs" style={{ border: "1px solid var(--app-border)", borderRadius: 10 }}>
              <Group gap="sm">
                <Key size={18} />
                <div>
                  <Text size="sm">{k.name ?? "Clé d’accès"}</Text>
                  <Text size="xs" c="dimmed">
                    Ajoutée le {formatDate(k.createdAt)}
                  </Text>
                </div>
              </Group>
              <Button
                size="xs"
                variant="subtle"
                color="brique"
                onClick={async () => {
                  const { error } = await authClient.passkey.deletePasskey({ id: k.id });
                  if (error) return notifyError(authErrorMessage(error));
                  passkeys.refetch?.();
                }}
              >
                Supprimer
              </Button>
            </Group>
          ))}
        </Stack>
      </Card>

      {hasPassword && <ChangePassword />}

      <Modal opened={askPassword !== null} onClose={() => setAskPassword(null)} title={<Text fw={640}>Confirmez votre mot de passe</Text>}>
        <Stack>
          <PasswordInput value={password} onChange={(e) => setPassword(e.currentTarget.value)} autoFocus label="Mot de passe" />
          <Button loading={busy} onClick={confirmPassword} disabled={!password}>
            Continuer
          </Button>
        </Stack>
      </Modal>

      <Modal opened={enrolling !== null} onClose={() => setEnrolling(null)} title={<Text fw={640}>Activer la double authentification</Text>} size="lg">
        {enrolling && (
          <Stack>
            <Text size="sm">1. Scannez ce QR code avec votre application d’authentification.</Text>
            <Group justify="center" p="md" style={{ background: "#fff", borderRadius: 12 }}>
              <QRCode value={enrolling.totpURI} size={176} />
            </Group>
            <Text size="sm">2. Conservez ces codes de secours en lieu sûr (chacun ne sert qu’une fois).</Text>
            <SimpleGrid cols={2} spacing={6}>
              {enrolling.backupCodes.map((c) => (
                <Code key={c} ta="center">
                  {c}
                </Code>
              ))}
            </SimpleGrid>
            <CopyButton value={enrolling.backupCodes.join("\n")}>
              {({ copied, copy }) => (
                <Button variant="default" size="xs" onClick={copy} w="fit-content">
                  {copied ? "Codes copiés" : "Copier les codes"}
                </Button>
              )}
            </CopyButton>
            <Text size="sm">3. Saisissez le code affiché par l’application.</Text>
            <PinInput length={6} type="number" oneTimeCode value={code} onChange={setCode} />
            <Button
              loading={busy}
              disabled={code.length !== 6}
              onClick={async () => {
                setBusy(true);
                const { error } = await authClient.twoFactor.verifyTotp({ code });
                setBusy(false);
                if (error) return notifyError(authErrorMessage(error));
                notifySuccess("Double authentification activée");
                setEnrolling(null);
                setCode("");
                router.refresh();
              }}
            >
              Vérifier et activer
            </Button>
          </Stack>
        )}
      </Modal>
    </Stack>
  );
}

const pwdSchema = z
  .object({ current: z.string().min(1, "Requis"), next: z.string().min(10, "10 caractères minimum").regex(/[0-9]/, "Ajoutez un chiffre"), confirm: z.string() })
  .refine((v) => v.next === v.confirm, { path: ["confirm"], message: "Les mots de passe ne correspondent pas" });

function ChangePassword() {
  const [saving, setSaving] = useState(false);
  const form = useForm({ mode: "uncontrolled", initialValues: { current: "", next: "", confirm: "" }, validate: schemaResolver(pwdSchema, { sync: true }) });
  return (
    <Card>
      <Title order={2} size="h3" mb="md">
        Mot de passe
      </Title>
      <form
        onSubmit={form.onSubmit(async (v) => {
          setSaving(true);
          const { error } = await authClient.changePassword({ currentPassword: v.current, newPassword: v.next, revokeOtherSessions: true });
          setSaving(false);
          if (error) return notifyError(authErrorMessage(error));
          notifySuccess("Mot de passe modifié. Vos autres sessions ont été déconnectées.");
          form.reset();
        })}
      >
        <Stack gap="sm" maw={420}>
          <PasswordInput label="Mot de passe actuel" autoComplete="current-password" key={form.key("current")} {...form.getInputProps("current")} />
          <PasswordInput label="Nouveau mot de passe" autoComplete="new-password" key={form.key("next")} {...form.getInputProps("next")} />
          <PasswordInput label="Confirmation" autoComplete="new-password" key={form.key("confirm")} {...form.getInputProps("confirm")} />
          <Button type="submit" loading={saving} w="fit-content">
            Modifier le mot de passe
          </Button>
        </Stack>
      </form>
    </Card>
  );
}

function DataSettings({ orgName, canExport, canDelete }: { orgName: string; canExport: boolean; canDelete: boolean }) {
  const router = useRouter();
  return (
    <Stack gap="lg" maw={760}>
      <Card>
        <Title order={2} size="h3">Vos données</Title>
        <Text size="sm" c="dimmed" mt={4}>
          ShopAgent ne conserve sur les créateurs que les données publiques fournies par l’API TikTok Shop (profil, statistiques agrégées). Les créateurs jamais contactés sont
          supprimés automatiquement après 90 jours sans mise à jour. Les accès TikTok sont chiffrés.
        </Text>
        <Group mt="md">
          <Button component="a" href="/api/export" leftSection={<DownloadSimple size={16} />} variant="default" disabled={!canExport}>
            Exporter toutes les données (JSON)
          </Button>
          {!canExport && (
            <Text size="xs" c="dimmed">
              Réservé aux propriétaires et administrateurs.
            </Text>
          )}
        </Group>
      </Card>
      <Card style={{ borderColor: "var(--mantine-color-brique-3)" }}>
        <Group gap="xs">
          <Warning size={20} color="var(--mantine-color-brique-6)" />
          <Title order={2} size="h3">Supprimer la marque</Title>
        </Group>
        <Text size="sm" c="dimmed" mt={4}>
          Supprime définitivement la marque et toutes ses données : boutique, créateurs, campagnes, commandes, recommandations et accès de l’équipe. Action irréversible.
        </Text>
        <Button
          mt="md"
          color="brique"
          variant="light"
          leftSection={<Trash size={16} />}
          disabled={!canDelete}
          onClick={() => {
            let typed = "";
            modals.openConfirmModal({
              title: "Supprimer définitivement la marque ?",
              children: (
                <Stack gap="xs">
                  <Text size="sm">
                    Pour confirmer, saisissez le nom de la marque : <strong>{orgName}</strong>
                  </Text>
                  <TextInput onChange={(e) => (typed = e.currentTarget.value)} placeholder={orgName} />
                </Stack>
              ),
              labels: { confirm: "Supprimer définitivement", cancel: "Annuler" },
              confirmProps: { color: "brique" },
              onConfirm: async () => {
                if (done(await deleteOrganizationAction(typed), "Marque supprimée")) {
                  router.push("/bienvenue");
                  router.refresh();
                }
              },
            });
          }}
        >
          Supprimer la marque
        </Button>
        {!canDelete && (
          <Text size="xs" c="dimmed" mt="xs">
            Réservé au propriétaire.{" "}
            <Anchor size="xs" href="/equipe">
              Voir l’équipe
            </Anchor>
          </Text>
        )}
      </Card>
    </Stack>
  );
}

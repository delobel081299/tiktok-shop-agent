import type { Metadata } from "next";
import Link from "next/link";
import { LegalDocument, LegalTable } from "@/components/legal/legal-document";
import { Fill, Verify } from "@/components/legal/todo";
import { COMPANY, SUBPROCESSORS } from "@/lib/legal";

export const metadata: Metadata = { title: "Politique de confidentialité" };

export default function ConfidentialitePage() {
  const privacy = <Fill value={COMPANY.privacyEmail ?? COMPANY.contactEmail} label="e-mail RGPD" />;
  return (
    <LegalDocument
      title="Politique de confidentialité"
      lead="Ce document explique quelles données personnelles ShopAgent traite, pourquoi, combien de temps, et comment exercer vos droits."
    >
      <h2>1. Qui est responsable</h2>
      <p>
        Pour les données de votre compte et de votre équipe, le responsable de traitement est <Fill value={COMPANY.legalName} label="raison sociale" />,{" "}
        <Fill value={COMPANY.address} label="adresse du siège" />. Contact pour toute question sur vos données : {privacy}.
      </p>
      <p>
        Pour les données des créateurs TikTok que votre marque recherche, note et contacte, c’est votre marque qui décide de leur usage : elle est responsable de
        traitement et ShopAgent agit comme sous-traitant, selon l’<Link href="/sous-traitance">accord de sous-traitance</Link>.
      </p>

      <h2>2. Données traitées</h2>
      <LegalTable
        head={["Données", "Pourquoi", "Base légale", "Durée"]}
        rows={[
          [
            "Compte : nom, e-mail, mot de passe chiffré (haché), clés d’accès, connexions Google",
            "Créer et sécuriser votre compte",
            "Exécution du contrat",
            "Tant que le compte existe",
          ],
          [
            "Sessions : adresse IP, navigateur, date",
            "Vous garder connecté, détecter les connexions suspectes",
            "Intérêt légitime (sécurité)",
            <>
              Session valable 30 jours. <Verify>suppression des sessions expirées</Verify>
            </>,
          ],
          ["Équipe : rôle, invitations envoyées", "Gérer les accès à une marque", "Exécution du contrat", "Tant que la marque existe"],
          [
            "Usage de l’application : événements clés (marque créée, campagne envoyée), sans contenu",
            "Comprendre et améliorer le produit",
            "Intérêt légitime ; consentement pour les cookies de mesure (section 6)",
            <Verify key="v">durée de conservation PostHog</Verify>,
          ],
          ["Erreurs techniques : trace de l’erreur, page concernée", "Corriger les pannes", "Intérêt légitime", <Verify key="v">durée de conservation Sentry</Verify>],
        ]}
      />
      <p>ShopAgent ne vend aucune donnée et n’en utilise aucune à des fins publicitaires.</p>

      <h2>3. Données des créateurs</h2>
      <p>
        ShopAgent obtient des données de créateurs uniquement via les interfaces officielles de TikTok Shop, à partir de la boutique que votre marque a connectée :
        pseudo, nom affiché, photo, biographie, catégories, statistiques publiques et d’affiliation (abonnés, vues, ventes), statistiques d’audience agrégées,
        et messages échangés dans le cadre d’une collaboration. Ces données servent à noter la pertinence d’un créateur pour vos produits et à gérer vos
        collaborations. Un créateur qui n’a jamais été contacté par votre marque est supprimé automatiquement après 90 jours sans mise à jour.
      </p>

      <h2>4. Intelligence artificielle</h2>
      <p>
        Pour noter les créateurs et rédiger les messages, ShopAgent envoie au modèle d’IA d’Anthropic les informations utiles à la tâche (profil public et
        statistiques du créateur, description de vos produits et de votre marque). Aucun mot de passe ni jeton d’accès n’est transmis.{" "}
        <Verify>engagement d’Anthropic de ne pas entraîner ses modèles sur ces données et durée de conservation côté Anthropic</Verify>.
      </p>

      <h2>5. Destinataires et sous-traitants</h2>
      <p>Vos données sont accessibles aux membres de votre marque selon leur rôle, et aux prestataires suivants, pour les seules finalités indiquées :</p>
      <LegalTable head={["Prestataire", "Rôle", "Localisation"]} rows={SUBPROCESSORS.map((s) => [s.name, s.purpose, s.location])} />
      <p>
        Lorsque des données sont transférées hors de l’Union européenne, notamment vers les États-Unis, le transfert est encadré par les garanties prévues au
        chapitre V du RGPD. <Verify>garantie retenue pour chaque prestataire (Data Privacy Framework ou clauses contractuelles types)</Verify>.
      </p>

      <h2 id="cookies">6. Cookies et stockage dans le navigateur</h2>
      <LegalTable
        head={["Nom", "Rôle", "Durée", "Accord requis"]}
        rows={[
          ["better-auth.session_token, better-auth.session_data", "Vous garder connecté", "30 jours", "Non, indispensable"],
          ["shopagent:consent (stockage local)", "Mémoriser votre choix sur les cookies", "6 mois", "Non, indispensable"],
          ["mantine-color-scheme-value (stockage local)", "Mémoriser le thème clair ou sombre", "Jusqu’à suppression", "Non, préférence demandée"],
          ["ph_… (PostHog)", "Mesurer l’usage de l’application", <Verify key="v">durée du cookie PostHog</Verify>, "Oui"],
        ]}
      />
      <p>
        Les cookies de mesure ne sont déposés qu’après votre accord, donné dans le bandeau affiché à votre première visite. Refuser n’a aucune conséquence sur
        l’utilisation de ShopAgent. Vous pouvez changer d’avis à tout moment avec le lien « Gérer les cookies » en bas des pages légales ; votre choix est
        redemandé au bout de 6 mois.
      </p>

      <h2>7. Sécurité</h2>
      <p>
        Les données sont hébergées dans l’Union européenne. Les échanges sont chiffrés (HTTPS), les mots de passe sont hachés, les jetons d’accès TikTok sont
        chiffrés en base (AES-256-GCM), et chaque marque ne voit que ses propres données. L’accès de l’équipe de l’éditeur aux données est limité au support et à
        la maintenance.
      </p>

      <h2>8. Vos droits</h2>
      <p>
        Vous disposez des droits d’accès, de rectification, d’effacement, de limitation, d’opposition et de portabilité, ainsi que du droit de définir des
        directives sur le sort de vos données après votre décès. Depuis les paramètres, le propriétaire d’une marque peut exporter toutes ses données et
        supprimer la marque. Pour toute autre demande, écrivez à {privacy} ; nous répondons sous un mois.
      </p>
      <p>
        Si vous estimez que vos droits ne sont pas respectés, vous pouvez saisir la CNIL (cnil.fr). Les créateurs qui souhaitent exercer leurs droits peuvent
        s’adresser à la marque qui les a contactés, ou à {privacy} : nous transmettons leur demande à la marque concernée.
      </p>
    </LegalDocument>
  );
}

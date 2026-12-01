import type { Metadata } from "next";
import Link from "next/link";
import { LegalDocument, LegalTable } from "@/components/legal/legal-document";
import { Fill, Verify } from "@/components/legal/todo";
import { COMPANY, SUBPROCESSORS } from "@/lib/legal";

export const metadata: Metadata = { title: "Accord de sous-traitance (RGPD)" };

export default function SousTraitancePage() {
  const privacy = <Fill value={COMPANY.privacyEmail ?? COMPANY.contactEmail} label="e-mail RGPD" />;
  return (
    <LegalDocument
      title="Accord de sous-traitance des données"
      lead="Cet accord, conclu en application de l’article 28 du RGPD, encadre les données personnelles que ShopAgent traite pour le compte de votre marque. Il fait partie des conditions d’utilisation et s’applique dès la création de votre marque."
    >
      <h2>1. Parties et rôles</h2>
      <p>
        La marque qui utilise ShopAgent est <strong>responsable de traitement</strong> : elle décide des créateurs qu’elle recherche, note et contacte.{" "}
        <Fill value={COMPANY.legalName} label="raison sociale" />, éditeur de ShopAgent, est <strong>sous-traitant</strong> : il traite ces données uniquement
        pour fournir le service, sur instruction de la marque.
      </p>

      <h2>2. Description du traitement</h2>
      <LegalTable
        head={["Élément", "Description"]}
        rows={[
          ["Objet", "Recherche, notation et contact de créateurs TikTok Shop ; suivi des collaborations, échantillons, vidéos et ventes affiliées"],
          ["Durée", "Celle de l’utilisation du service par la marque"],
          ["Personnes concernées", "Créateurs TikTok Shop ; membres de l’équipe de la marque"],
          [
            "Données",
            "Pseudo, nom affiché, photo, biographie, catégories, statistiques publiques, d’affiliation et d’audience agrégées, messages, état des collaborations et commandes affiliées",
          ],
          ["Données sensibles", "Aucune ; la marque s’engage à ne pas en saisir"],
          ["Opérations", "Collecte via TikTok Shop, stockage, notation (y compris par IA), rédaction de messages, envoi après validation, suppression"],
        ]}
      />

      <h2>3. Engagements du sous-traitant</h2>
      <ul>
        <li>Traiter les données uniquement sur instruction documentée de la marque, données par ses réglages et ses actions dans ShopAgent.</li>
        <li>Garantir la confidentialité : les personnes autorisées à accéder aux données sont tenues au secret.</li>
        <li>
          Assurer la sécurité prévue à l’article 32 du RGPD : hébergement dans l’Union européenne, chiffrement des échanges et des jetons d’accès, isolement
          strict des données entre marques. <Verify>sauvegardes de la base, pas encore en place</Verify>
        </li>
        <li>Aider la marque à répondre aux demandes d’exercice de droits des créateurs, et lui transmettre toute demande reçue directement.</li>
        <li>Notifier à la marque toute violation de données dans les meilleurs délais, et au plus tard 48 heures après en avoir eu connaissance.</li>
        <li>Aider la marque pour ses analyses d’impact et ses échanges avec la CNIL, lorsque cela concerne le service.</li>
        <li>Mettre à disposition les informations nécessaires pour démontrer le respect de cet accord, et permettre des audits raisonnables.</li>
      </ul>

      <h2>4. Sous-traitants ultérieurs</h2>
      <p>La marque autorise le recours aux prestataires suivants. Chacun est lié par des obligations de protection au moins équivalentes à cet accord.</p>
      <LegalTable head={["Prestataire", "Rôle", "Localisation"]} rows={SUBPROCESSORS.map((s) => [s.name, s.purpose, s.location])} />
      <p>
        Tout ajout ou remplacement est annoncé au moins 30 jours à l’avance ; la marque peut s’y opposer pour un motif légitime et, à défaut d’accord, supprimer
        sa marque. Les transferts hors de l’Union européenne sont encadrés par les garanties du chapitre V du RGPD.{" "}
        <Verify>garantie retenue pour chaque prestataire</Verify>.
      </p>

      <h2>5. Engagements de la marque</h2>
      <ul>
        <li>Disposer d’une base légale pour contacter les créateurs, et les informer du traitement de leurs données.</li>
        <li>N’utiliser ShopAgent que pour des collaborations commerciales, dans le respect des conditions de TikTok Shop.</li>
        <li>Valider chaque message avant son envoi.</li>
      </ul>

      <h2>6. Fin du traitement</h2>
      <p>
        La marque peut exporter ses données à tout moment depuis les paramètres. La suppression de la marque efface immédiatement toutes ses données, y compris
        celles des créateurs. <Verify>effacement dans les sauvegardes, une fois celles-ci en place</Verify>. Pendant l’utilisation,
        un créateur jamais contacté par la marque est supprimé automatiquement après 90 jours sans mise à jour.
      </p>

      <h2>7. Contact</h2>
      <p>
        Pour toute question sur cet accord : {privacy}. Voir aussi la <Link href="/confidentialite">politique de confidentialité</Link>.
      </p>
    </LegalDocument>
  );
}

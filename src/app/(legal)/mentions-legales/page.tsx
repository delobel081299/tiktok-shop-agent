import type { Metadata } from "next";
import Link from "next/link";
import { LegalDocument } from "@/components/legal/legal-document";
import { Fill } from "@/components/legal/todo";
import { COMPANY, HOST } from "@/lib/legal";

export const metadata: Metadata = { title: "Mentions légales" };

export default function MentionsLegalesPage() {
  return (
    <LegalDocument title="Mentions légales" lead="Informations prévues par l’article 6 de la loi n° 2004-575 du 21 juin 2004 pour la confiance dans l’économie numérique.">
      <h2>Éditeur</h2>
      <p>
        ShopAgent est édité par <Fill value={COMPANY.legalName} label="raison sociale" />, <Fill value={COMPANY.legalForm} label="forme juridique et capital" />,
        dont le siège social est situé <Fill value={COMPANY.address} label="adresse du siège" />, immatriculée sous le numéro{" "}
        <Fill value={COMPANY.registration} label="RCS et ville" />.
      </p>
      <p>
        Numéro de TVA intracommunautaire : <Fill value={COMPANY.vatNumber} label="numéro de TVA" />.
        <br />
        Directeur ou directrice de la publication : <Fill value={COMPANY.publicationDirector} label="nom et fonction" />.
        <br />
        Contact : <Fill value={COMPANY.contactEmail} label="e-mail de contact" />.
      </p>

      <h2>Hébergeur</h2>
      <p>
        L’application et ses données sont hébergées par {HOST.name}, <Fill value={HOST.address} label="adresse de l’hébergeur" />, {HOST.website}, sur des
        serveurs situés dans l’{HOST.region}.
      </p>

      <h2>Propriété intellectuelle</h2>
      <p>
        L’application ShopAgent, sa marque, son logo, ses textes et son code sont protégés par le droit de la propriété intellectuelle. Toute reproduction ou
        réutilisation sans autorisation écrite de l’éditeur est interdite. Les contenus que vous importez (catalogue, messages, données de votre boutique)
        restent les vôtres.
      </p>
      <p>TikTok et TikTok Shop sont des marques de leurs propriétaires respectifs. ShopAgent n’est ni édité ni approuvé par TikTok.</p>

      <h2>Données personnelles</h2>
      <p>
        Le traitement de vos données est décrit dans la <Link href="/confidentialite">politique de confidentialité</Link>. Pour les données des créateurs que
        vous traitez avec ShopAgent, voir l’<Link href="/sous-traitance">accord de sous-traitance</Link>.
      </p>
    </LegalDocument>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { LegalDocument } from "@/components/legal/legal-document";
import { Fill, Verify } from "@/components/legal/todo";
import { COMPANY } from "@/lib/legal";

export const metadata: Metadata = { title: "Conditions d’utilisation" };

export default function ConditionsPage() {
  return (
    <LegalDocument
      title="Conditions générales d’utilisation"
      lead="Ces conditions s’appliquent à l’utilisation de ShopAgent par les marques et agences qui créent un compte. ShopAgent est un service professionnel : il n’est pas destiné aux consommateurs."
    >
      <h2>1. Objet</h2>
      <p>
        ShopAgent aide les marques vendant sur TikTok Shop France à gérer leur programme d’affiliation : recherche et notation de créateurs, invitations à des
        collaborations ciblées, relances, suivi des échantillons, des vidéos et des ventes, et recommandations hebdomadaires. Le service est édité par{" "}
        <Fill value={COMPANY.legalName} label="raison sociale" /> (« l’éditeur »).
      </p>

      <h2>2. Accès au service</h2>
      <p>
        Le service est ouvert en bêta fermée, sur invitation. Pendant la bêta, des fonctions peuvent évoluer ou être retirées, et le service peut connaître des
        interruptions. <Verify>conditions tarifaires de la bêta (gratuite ou payante, durée)</Verify>.
      </p>
      <p>
        Pour créer un compte, vous devez agir pour le compte d’une entreprise et être habilité à l’engager. Vous acceptez ces conditions au nom de cette
        entreprise.
      </p>

      <h2>3. Compte et sécurité</h2>
      <p>
        Vous êtes responsable de la confidentialité de vos moyens de connexion et des actions faites depuis votre compte. Le propriétaire d’une marque décide
        des personnes invitées dans son équipe et de leur rôle. Signalez sans délai toute utilisation non autorisée à{" "}
        <Fill value={COMPANY.contactEmail} label="e-mail de contact" />.
      </p>

      <h2>4. Connexion de votre boutique TikTok Shop</h2>
      <p>
        ShopAgent accède à votre boutique uniquement après votre autorisation sur TikTok Shop, et seulement aux données nécessaires au service (produits,
        affiliation, commandes affiliées, messagerie créateurs). Toutes les opérations passent par les interfaces officielles de TikTok ; ShopAgent n’automatise
        jamais un navigateur sur TikTok. Vous restez soumis aux conditions de TikTok Shop et pouvez retirer l’autorisation à tout moment depuis ShopAgent ou
        depuis TikTok.
      </p>

      <h2>5. Intelligence artificielle</h2>
      <p>
        Les scores, explications, messages et recommandations produits par l’IA sont des suggestions. Ils peuvent contenir des erreurs. Aucun message n’est
        envoyé à un créateur sans votre validation : vous relisez et validez chaque invitation avant l’envoi. Vous restez responsable des messages que vous
        envoyez et des collaborations que vous concluez.
      </p>

      <h2>6. Vos engagements</h2>
      <ul>
        <li>Respecter les conditions de TikTok Shop et la réglementation applicable, notamment la loi n° 2023-451 du 9 juin 2023 sur l’influence commerciale.</li>
        <li>Ne contacter les créateurs que pour des collaborations sincères, sans message trompeur ni sollicitation abusive.</li>
        <li>Fournir des informations exactes sur vos produits, vos commissions et vos échantillons.</li>
        <li>Ne pas tenter d’accéder aux données d’une autre marque ni de perturber le service.</li>
      </ul>

      <h2>7. Vos données</h2>
      <p>
        Les données de votre marque vous appartiennent. Vous pouvez les exporter à tout moment depuis les paramètres, et supprimer votre marque et toutes ses
        données. Pour les données des créateurs, l’éditeur agit en sous-traitant selon l’<Link href="/sous-traitance">accord de sous-traitance</Link> ; pour vos
        données de compte, voir la <Link href="/confidentialite">politique de confidentialité</Link>.
      </p>

      <h2>8. Disponibilité et responsabilité</h2>
      <p>
        L’éditeur met en œuvre les moyens raisonnables pour assurer la disponibilité et la sécurité du service, sans garantie de résultat commercial : un bon
        score ne garantit pas une vente. L’éditeur n’est pas responsable des indisponibilités ou des changements des interfaces de TikTok.{" "}
        <Verify>plafond de responsabilité et exclusions</Verify>.
      </p>

      <h2>9. Durée et résiliation</h2>
      <p>
        Les présentes conditions s’appliquent tant que votre compte existe. Vous pouvez supprimer votre marque à tout moment. L’éditeur peut suspendre un compte
        qui ne respecte pas ces conditions, après vous en avoir informé, sauf urgence.
      </p>

      <h2>10. Modification des conditions</h2>
      <p>
        L’éditeur peut modifier ces conditions. Vous serez informé par e-mail ou dans l’application au moins 30 jours avant l’entrée en vigueur d’un changement
        important. La date de dernière mise à jour figure en haut de cette page.
      </p>

      <h2>11. Droit applicable</h2>
      <p>
        Ces conditions sont soumises au droit français. En cas de litige, et après une tentative de résolution amiable, les tribunaux de{" "}
        <Fill value={COMPANY.court} label="ville du tribunal compétent" /> sont seuls compétents.
      </p>
    </LegalDocument>
  );
}

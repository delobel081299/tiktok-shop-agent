/**
 * Company details shown on the legal pages. Every `null` renders as a visible amber « à compléter » marker,
 * so a page can never ship with a silently missing mention. Fill these in before opening the beta.
 */
export const COMPANY = {
  /** Raison sociale, e.g. « MakeYourApp SAS ». */
  legalName: null as string | null,
  /** Forme juridique et capital, e.g. « SAS au capital de 1 000 € ». */
  legalForm: null as string | null,
  /** Adresse du siège social. */
  address: null as string | null,
  /** RCS + ville, e.g. « RCS Paris 123 456 789 ». */
  registration: null as string | null,
  /** Numéro de TVA intracommunautaire. */
  vatNumber: null as string | null,
  /** Directeur ou directrice de la publication (nom, fonction). */
  publicationDirector: null as string | null,
  /** E-mail de contact général. */
  contactEmail: null as string | null,
  /** E-mail pour les demandes RGPD (peut être le même). */
  privacyEmail: null as string | null,
  /** Ville du tribunal compétent (siège social). */
  court: null as string | null,
};

export const HOST = {
  name: "Railway Corporation",
  /** Adresse postale de l’hébergeur (mention obligatoire). */
  address: null as string | null,
  website: "railway.com",
  region: "Union européenne (Amsterdam, Pays-Bas)",
};

/** Date of the last substantive change to the legal documents. */
export const LEGAL_UPDATED_AT = "2026-12-01";

export const LEGAL_DOCS = [
  { href: "/conditions", label: "Conditions d’utilisation" },
  { href: "/confidentialite", label: "Confidentialité" },
  { href: "/sous-traitance", label: "Sous-traitance RGPD" },
  { href: "/mentions-legales", label: "Mentions légales" },
] as const;

/** Third parties that process personal data for ShopAgent (art. 28 GDPR). Keep in sync with the code. */
export const SUBPROCESSORS = [
  { name: "Railway Corporation", purpose: "Hébergement de l’application et de la base de données", location: "Serveurs dans l’UE (Amsterdam)" },
  { name: "Anthropic, PBC", purpose: "IA : notation des créateurs, rédaction des messages et du rapport hebdomadaire", location: "États-Unis" },
  { name: "Resend", purpose: "Envoi des e-mails de service (vérification, invitations, rapport)", location: "Envoi depuis l’UE (Irlande)" },
  { name: "PostHog", purpose: "Mesure d’audience de l’application, avec votre accord", location: "UE (Francfort)" },
  { name: "Functional Software (Sentry)", purpose: "Détection des erreurs techniques", location: "UE (Francfort)" },
  { name: "TikTok Shop", purpose: "Source des données de boutique, de créateurs et de ventes, via la connexion de votre boutique", location: "Selon les conditions de TikTok" },
] as const;

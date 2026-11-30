export const CAMPAIGN_STATUS: Record<string, { label: string; color: string }> = {
  draft: { label: "Préparation", color: "gray" },
  review: { label: "À valider", color: "ambre" },
  sending: { label: "Envoi en cours", color: "sapin" },
  active: { label: "En cours", color: "sapin" },
  completed: { label: "Terminée", color: "gray" },
  archived: { label: "Archivée", color: "gray" },
};

/** Stage colours: shades of the signature green, brique for ended collaborations. */
export const STAGE_COLORS: Record<string, string> = {
  draft: "gray.4",
  invited: "sapin.2",
  accepted: "sapin.3",
  sample_sent: "sapin.4",
  video_posted: "sapin.5",
  generating_sales: "sapin.7",
  declined: "gray.5",
  expired: "gray.5",
  stopped: "brique.5",
};

export const MESSAGE_STATUS: Record<string, { label: string; color: string }> = {
  pending: { label: "En rédaction", color: "gray" },
  draft: { label: "À relire", color: "ambre" },
  approved: { label: "Validé", color: "sapin" },
  rejected: { label: "Écarté", color: "brique" },
  sent: { label: "Envoyé", color: "gray" },
};

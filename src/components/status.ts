export const CAMPAIGN_STATUS: Record<string, { label: string; color: string }> = {
  draft: { label: "Préparation", color: "gray" },
  review: { label: "À valider", color: "yellow" },
  sending: { label: "Envoi en cours", color: "ink" },
  active: { label: "En cours", color: "mint" },
  completed: { label: "Terminée", color: "gray" },
  archived: { label: "Archivée", color: "gray" },
};

export const STAGE_COLORS: Record<string, string> = {
  draft: "gray",
  invited: "ink",
  accepted: "violet",
  sample_sent: "yellow",
  video_posted: "orange",
  generating_sales: "mint",
  declined: "gray",
  expired: "gray",
  stopped: "coral",
};

export const MESSAGE_STATUS: Record<string, { label: string; color: string }> = {
  pending: { label: "En rédaction", color: "gray" },
  draft: { label: "À relire", color: "yellow" },
  approved: { label: "Validé", color: "mint" },
  rejected: { label: "Écarté", color: "coral" },
  sent: { label: "Envoyé", color: "ink" },
};

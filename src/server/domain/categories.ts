/** Canonical TikTok Shop FR product categories used across the app (French labels). */
export const CATEGORIES = [
  "Beauté & soins",
  "Mode femme",
  "Mode homme",
  "Bijoux & accessoires",
  "Maison & déco",
  "Cuisine & gastronomie",
  "Sport & fitness",
  "Santé & bien-être",
  "High-tech",
  "Bébé & enfants",
  "Animaux",
  "Jeux & loisirs",
] as const;

export type Category = (typeof CATEGORIES)[number];

/** Categories whose audiences overlap — used for partial category fit. */
export const RELATED_CATEGORIES: Record<string, string[]> = {
  "Beauté & soins": ["Santé & bien-être", "Mode femme", "Bijoux & accessoires"],
  "Mode femme": ["Bijoux & accessoires", "Beauté & soins"],
  "Mode homme": ["Sport & fitness", "High-tech"],
  "Bijoux & accessoires": ["Mode femme", "Beauté & soins"],
  "Maison & déco": ["Cuisine & gastronomie", "Bébé & enfants"],
  "Cuisine & gastronomie": ["Maison & déco", "Santé & bien-être"],
  "Sport & fitness": ["Santé & bien-être", "Mode homme"],
  "Santé & bien-être": ["Sport & fitness", "Beauté & soins", "Cuisine & gastronomie"],
  "High-tech": ["Jeux & loisirs", "Mode homme"],
  "Bébé & enfants": ["Maison & déco", "Jeux & loisirs"],
  Animaux: ["Maison & déco"],
  "Jeux & loisirs": ["High-tech", "Bébé & enfants"],
};

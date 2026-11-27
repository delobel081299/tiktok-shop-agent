import type { TikTokCreator, TikTokProduct } from "../types";
import { prng } from "./random";

// ─── Creators ───────────────────────────────────────────────────────────────

const FEMALE = ["Léa", "Camille", "Manon", "Chloé", "Inès", "Sarah", "Emma", "Jade", "Louise", "Zoé", "Clara", "Juliette", "Lina", "Anaïs", "Maëlys", "Océane", "Marine", "Pauline", "Elodie", "Margaux", "Nora", "Yasmine", "Salomé", "Lou", "Agathe", "Charlotte", "Mathilde", "Romane", "Alice", "Amandine"];
const MALE = ["Lucas", "Hugo", "Thomas", "Nathan", "Théo", "Louis", "Maxime", "Antoine", "Yanis", "Mehdi", "Julien", "Romain", "Kevin", "Bastien", "Adrien", "Enzo", "Quentin", "Sami", "Arthur", "Paul"];
const LAST = ["Martin", "Bernard", "Dubois", "Moreau", "Laurent", "Simon", "Michel", "Lefèvre", "Leroy", "Roux", "David", "Bertrand", "Morel", "Fournier", "Girard", "Bonnet", "Dupont", "Lambert", "Fontaine", "Rousseau", "Vincent", "Muller", "Faure", "André", "Mercier", "Blanc", "Guérin", "Boyer", "Garnier", "Chevalier", "Benali", "Haddad", "Nguyen", "Da Silva", "Diallo"];
const CITIES = ["Paris", "Lyon", "Marseille", "Bordeaux", "Lille", "Nantes", "Toulouse", "Nice", "Strasbourg", "Montpellier", "Rennes", "Grenoble", "Annecy", "Biarritz", "Rouen", "Dijon"];

interface Niche {
  category: string;
  secondary: string[];
  keywords: string[];
  handleWords: string[];
  bios: string[];
  femaleShare: [number, number];
}

const NICHES: Niche[] = [
  {
    category: "Beauté & soins",
    secondary: ["Santé & bien-être", "Mode femme"],
    keywords: ["skincare", "routine", "sérum", "maquillage", "teint", "crème", "cheveux", "clean beauty", "glow", "parfum", "vitamine", "hydratation"],
    handleWords: ["glow", "beauty", "skin", "makeup", "belle", "teint"],
    bios: ["Routine skincare & bons plans beauté ✨", "Maquilleuse pro — je teste tout pour vous 💄", "Peau sensible, je partage ce qui marche vraiment", "Clean beauty & produits français 🇫🇷"],
    femaleShare: [0.75, 0.95],
  },
  {
    category: "Mode femme",
    secondary: ["Bijoux & accessoires", "Beauté & soins"],
    keywords: ["outfit", "look", "tenue", "robe", "haul", "mode", "style", "vintage", "basique", "jean", "dressing"],
    handleWords: ["style", "outfit", "dressing", "mode", "chic", "looks"],
    bios: ["Looks du quotidien à petit prix 👗", "Styliste perso — inspi tenues chaque jour", "Mode responsable & seconde main ♻️", "Haul & essayages honnêtes"],
    femaleShare: [0.7, 0.92],
  },
  {
    category: "Mode homme",
    secondary: ["Sport & fitness", "High-tech"],
    keywords: ["outfit", "streetwear", "sneakers", "montre", "barbe", "style", "look", "basique", "chemise"],
    handleWords: ["street", "dapper", "kicks", "style", "drip"],
    bios: ["Streetwear & sneakers 👟", "Le style homme sans prise de tête", "Conseils look & grooming"],
    femaleShare: [0.15, 0.4],
  },
  {
    category: "Bijoux & accessoires",
    secondary: ["Mode femme", "Beauté & soins"],
    keywords: ["bijoux", "collier", "bague", "acier inoxydable", "sac", "montre", "accessoire", "or", "boucles"],
    handleWords: ["bijoux", "gold", "bling", "accessoires"],
    bios: ["Bijoux minimalistes & idées cadeaux 💍", "Accessoires coup de cœur chaque semaine", "Créatrice — j'adore les pièces dorées"],
    femaleShare: [0.75, 0.95],
  },
  {
    category: "Maison & déco",
    secondary: ["Cuisine & gastronomie", "Bébé & enfants"],
    keywords: ["déco", "rangement", "ménage", "astuce", "intérieur", "organisation", "bougie", "linge", "home tour", "nettoyage"],
    handleWords: ["home", "deco", "nid", "maison", "cocon"],
    bios: ["Astuces ménage & rangement 🧽", "Déco petit budget, intérieur cosy", "Home organisation & routines maison", "Je rénove mon appart en DIY 🔨"],
    femaleShare: [0.65, 0.88],
  },
  {
    category: "Cuisine & gastronomie",
    secondary: ["Maison & déco", "Santé & bien-être"],
    keywords: ["recette", "cuisine", "airfryer", "batch cooking", "pâtisserie", "healthy", "ustensile", "épices", "café", "apéro"],
    handleWords: ["cuisine", "food", "miam", "recettes", "gourmand"],
    bios: ["Recettes faciles en 15 minutes 🍳", "Batch cooking pour toute la famille", "Pâtissière amateur, gourmande assumée 🍰", "Air fryer addict"],
    femaleShare: [0.55, 0.8],
  },
  {
    category: "Sport & fitness",
    secondary: ["Santé & bien-être", "Mode homme"],
    keywords: ["fitness", "musculation", "running", "protéine", "yoga", "pilates", "home workout", "nutrition", "gainage", "abdos"],
    handleWords: ["fit", "coach", "run", "gym", "move"],
    bios: ["Coach sportif — séances à la maison 💪", "Runner & nutrition sportive", "Pilates & yoga pour débutants 🧘", "Transformation physique, sans régime"],
    femaleShare: [0.35, 0.7],
  },
  {
    category: "Santé & bien-être",
    secondary: ["Sport & fitness", "Beauté & soins", "Cuisine & gastronomie"],
    keywords: ["bien-être", "sommeil", "complément", "naturel", "méditation", "routine", "tisane", "vitamine", "stress", "énergie"],
    handleWords: ["zen", "wellness", "vital", "naturo"],
    bios: ["Naturopathe — conseils bien-être au naturel 🌿", "Mieux dormir, mieux vivre", "Routine du matin & santé mentale"],
    femaleShare: [0.65, 0.9],
  },
  {
    category: "High-tech",
    secondary: ["Jeux & loisirs", "Mode homme"],
    keywords: ["tech", "gadget", "smartphone", "écouteurs", "setup", "unboxing", "test", "accessoire", "charge", "gaming"],
    handleWords: ["tech", "geek", "gadget", "setup", "unbox"],
    bios: ["Tests de gadgets tech honnêtes 📱", "Unboxing & bons plans high-tech", "Mon setup, vos questions"],
    femaleShare: [0.15, 0.35],
  },
  {
    category: "Bébé & enfants",
    secondary: ["Maison & déco", "Jeux & loisirs"],
    keywords: ["maman", "bébé", "parentalité", "jouet", "puériculture", "enfant", "routine", "montessori", "naissance"],
    handleWords: ["maman", "mini", "family", "petits"],
    bios: ["Maman de 3, astuces du quotidien 👶", "Parentalité positive & Montessori", "Tests puériculture sans filtre"],
    femaleShare: [0.8, 0.95],
  },
  {
    category: "Animaux",
    secondary: ["Maison & déco"],
    keywords: ["chien", "chat", "croquettes", "animaux", "dressage", "jouet", "toilettage", "chiot"],
    handleWords: ["woof", "miaou", "pets", "toutou"],
    bios: ["La vie avec mes 2 golden 🐶", "Chats & astuces de dressage", "Tout pour le bien-être animal"],
    femaleShare: [0.6, 0.85],
  },
  {
    category: "Jeux & loisirs",
    secondary: ["High-tech", "Bébé & enfants"],
    keywords: ["jeu de société", "puzzle", "lego", "loisirs créatifs", "diy", "gaming", "manga", "collection"],
    handleWords: ["games", "play", "fun", "diy"],
    bios: ["Jeux de société & soirées entre amis 🎲", "Loisirs créatifs & DIY", "Collectionneur, je montre tout"],
    femaleShare: [0.35, 0.65],
  },
];

const NICHE_WEIGHTS = [22, 16, 6, 9, 13, 11, 10, 8, 8, 8, 5, 4];

function slug(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-z0-9]+/g, "");
}

function weightedNiche(r: ReturnType<typeof prng>): Niche {
  const total = NICHE_WEIGHTS.reduce((a, b) => a + b, 0);
  let x = r.next() * total;
  for (let i = 0; i < NICHES.length; i++) {
    x -= NICHE_WEIGHTS[i]!;
    if (x <= 0) return NICHES[i]!;
  }
  return NICHES[0]!;
}

function normalize(buckets: Record<string, number>) {
  const sum = Object.values(buckets).reduce((a, b) => a + b, 0);
  return Object.fromEntries(Object.entries(buckets).map(([k, v]) => [k, Math.round((v / sum) * 100) / 100]));
}

let cachedCreators: TikTokCreator[] | null = null;

/** ~200 realistic (fictional) French TikTok creators. Deterministic. */
export function mockCreators(): TikTokCreator[] {
  if (cachedCreators) return cachedCreators;
  const r = prng(20250331);
  const usedHandles = new Set<string>();
  const out: TikTokCreator[] = [];

  for (let i = 0; i < 200; i++) {
    const niche = weightedNiche(r);
    const femaleShare = niche.femaleShare[0] + r.next() * (niche.femaleShare[1] - niche.femaleShare[0]);
    const isFemale = r.chance(femaleShare > 0.5 ? 0.85 : 0.25);
    const first = r.pick(isFemale ? FEMALE : MALE);
    const last = r.pick(LAST);
    const word = r.pick(niche.handleWords);
    const styles = [
      `${slug(first)}.${word}`,
      `${slug(first)}_${slug(last)}`,
      `${word}.by.${slug(first)}`,
      `chez.${slug(first)}`,
      `${slug(first)}${word}`,
      `${slug(first)}.${slug(r.pick(CITIES))}`,
    ];
    let handle = r.pick(styles);
    while (usedHandles.has(handle)) handle = `${handle}${r.int(1, 99)}`;
    usedHandles.add(handle);

    // Followers: heavy tail from 1.2k to 1.8M
    const followerCount = Math.round(r.skewed(1_200, 1_800_000, 3.2) / 100) * 100;
    const sizeFactor = Math.log10(followerCount) - 3; // 0..~3.3
    const engagementRate = Math.round(Math.max(0.008, 0.11 - sizeFactor * 0.022 + (r.next() - 0.5) * 0.04) * 1000) / 1000;
    const avgViews = Math.round(followerCount * (0.08 + r.next() * 0.5));
    const isSeller = r.chance(0.82);
    const gmv30dCents = isSeller ? Math.round(r.skewed(5_000, 9_000_000, 2.4) * (0.4 + sizeFactor / 2.2)) : 0;
    const unitsSold30d = Math.round(gmv30dCents / 100 / (12 + r.next() * 30));

    const secondary = niche.secondary.filter(() => r.chance(0.45));
    const kw = new Set<string>();
    while (kw.size < r.int(4, 7)) kw.add(r.pick(niche.keywords));

    const age = normalize({
      "18-24": 0.2 + r.next() * 0.5,
      "25-34": 0.25 + r.next() * 0.4,
      "35-44": 0.05 + r.next() * 0.25,
      "45+": 0.02 + r.next() * 0.15,
    });

    out.push({
      externalId: `tt_cr_${(7_100_000_000 + i * 7_919).toString()}`,
      handle,
      displayName: r.chance(0.6) ? `${first} ${last}` : `${first} | ${niche.category.split(" ")[0]}`,
      avatarUrl: `https://api.dicebear.com/9.x/notionists/svg?seed=${encodeURIComponent(handle)}&backgroundColor=f1ede4,e4ecf1,f1e4ea`,
      bio: `${r.pick(niche.bios)} · ${r.pick(CITIES)}`,
      followerCount,
      categories: [niche.category, ...secondary],
      keywords: [...kw],
      gmv30dCents,
      unitsSold30d,
      avgViews,
      engagementRate,
      videosPerWeek: Math.round((0.5 + r.next() * 9) * 10) / 10,
      audience: {
        femaleShare: Math.round(femaleShare * 100) / 100,
        ageBuckets: age,
        franceShare: Math.round((0.55 + r.next() * 0.43) * 100) / 100,
      },
    });
  }
  cachedCreators = out;
  return out;
}

// ─── Demo shops & catalogs ──────────────────────────────────────────────────

export interface MockShopTemplate {
  key: string;
  name: string;
  tagline: string;
  products: Omit<TikTokProduct, "externalId" | "currency" | "status">[];
}

const img = (seed: string) => `https://api.dicebear.com/9.x/shapes/svg?seed=${encodeURIComponent(seed)}`;

export const MOCK_SHOPS: MockShopTemplate[] = [
  {
    key: "lumiere",
    name: "Maison Lumière",
    tagline: "Cosmétiques naturels fabriqués en Provence",
    products: [
      { title: "Sérum éclat vitamine C 30 ml", description: "Sérum visage à la vitamine C stabilisée pour un teint lumineux et unifié.", category: "Beauté & soins", priceCents: 2990, imageUrl: img("serum"), stock: 840, targetAudience: { gender: "female", ageRange: "25-34" } },
      { title: "Crème hydratante à l’aloe vera", description: "Hydratation 24 h, peaux sensibles, 98 % d’ingrédients d’origine naturelle.", category: "Beauté & soins", priceCents: 2290, imageUrl: img("creme"), stock: 1200, targetAudience: { gender: "female", ageRange: "25-34" } },
      { title: "Huile sèche cheveux & corps", description: "Huile nourrissante au monoï et à l’argan, parfum fleur de tiaré.", category: "Beauté & soins", priceCents: 1990, imageUrl: img("huile"), stock: 650, targetAudience: { gender: "female", ageRange: "18-24" } },
      { title: "Coffret routine glow", description: "Nettoyant, sérum et crème : la routine complète pour une peau qui rayonne.", category: "Beauté & soins", priceCents: 5900, imageUrl: img("coffret"), stock: 300, targetAudience: { gender: "female", ageRange: "25-34" } },
      { title: "Baume à lèvres réparateur", description: "Karité et cire d’abeille, lèvres douces toute la journée.", category: "Beauté & soins", priceCents: 890, imageUrl: img("baume"), stock: 2100, targetAudience: { gender: "mixed", ageRange: "18-24" } },
      { title: "Brume d’oreiller lavande", description: "Brume apaisante aux huiles essentielles pour mieux dormir.", category: "Santé & bien-être", priceCents: 1490, imageUrl: img("brume"), stock: 500, targetAudience: { gender: "female", ageRange: "25-34" } },
      { title: "Patchs yeux hydrogel", description: "Patchs défatigants à l’acide hyaluronique, effet coup d’éclat en 15 minutes.", category: "Beauté & soins", priceCents: 1290, imageUrl: img("patchs"), stock: 980, targetAudience: { gender: "female", ageRange: "18-24" } },
      { title: "Savon solide surgras", description: "Saponifié à froid, sans parfum, idéal peaux réactives.", category: "Beauté & soins", priceCents: 690, imageUrl: img("savon"), stock: 1500, targetAudience: { gender: "mixed", ageRange: "25-34" } },
    ],
  },
  {
    key: "atelier-sport",
    name: "Atelier Sportif",
    tagline: "Équipement fitness pensé pour la maison",
    products: [
      { title: "Tapis de yoga liège 6 mm", description: "Antidérapant, naturel et recyclable. Idéal yoga & pilates.", category: "Sport & fitness", priceCents: 4900, imageUrl: img("tapis"), stock: 400, targetAudience: { gender: "female", ageRange: "25-34" } },
      { title: "Élastiques de résistance (set de 5)", description: "5 niveaux de résistance pour un home workout complet.", category: "Sport & fitness", priceCents: 1990, imageUrl: img("elastiques"), stock: 1300, targetAudience: { gender: "mixed", ageRange: "18-24" } },
      { title: "Gourde isotherme 750 ml", description: "Garde au frais 24 h, sans BPA, gravure possible.", category: "Sport & fitness", priceCents: 2490, imageUrl: img("gourde"), stock: 900, targetAudience: { gender: "mixed", ageRange: "25-34" } },
      { title: "Protéine végétale vanille 1 kg", description: "Pois & riz, 22 g de protéines par dose, fabriquée en France.", category: "Santé & bien-être", priceCents: 3490, imageUrl: img("proteine"), stock: 600, targetAudience: { gender: "mixed", ageRange: "25-34" } },
      { title: "Haltères ajustables 2 × 10 kg", description: "Changement de charge en 2 secondes, encombrement minimal.", category: "Sport & fitness", priceCents: 8900, imageUrl: img("halteres"), stock: 150, targetAudience: { gender: "male", ageRange: "25-34" } },
      { title: "Legging gainant taille haute", description: "Tissu opaque et respirant, poche téléphone.", category: "Mode femme", priceCents: 3990, imageUrl: img("legging"), stock: 700, targetAudience: { gender: "female", ageRange: "18-24" } },
    ],
  },
  {
    key: "petit-nid",
    name: "Petit Nid",
    tagline: "Déco & puériculture douce pour toute la famille",
    products: [
      { title: "Veilleuse nuage rechargeable", description: "Lumière douce, 7 couleurs, minuteur d’extinction.", category: "Bébé & enfants", priceCents: 2990, imageUrl: img("veilleuse"), stock: 520, targetAudience: { gender: "female", ageRange: "25-34" } },
      { title: "Boîtes de rangement en coton tressé", description: "Lot de 3 paniers pour une chambre bien rangée.", category: "Maison & déco", priceCents: 3490, imageUrl: img("paniers"), stock: 410, targetAudience: { gender: "female", ageRange: "25-34" } },
      { title: "Tour d’observation Montessori", description: "Bois massif, réglable en hauteur, pour cuisiner avec les enfants.", category: "Bébé & enfants", priceCents: 12900, imageUrl: img("tour"), stock: 90, targetAudience: { gender: "female", ageRange: "25-34" } },
      { title: "Bougie parfumée figue & cèdre", description: "Cire végétale, 45 h de combustion, coulée en France.", category: "Maison & déco", priceCents: 2490, imageUrl: img("bougie"), stock: 800, targetAudience: { gender: "female", ageRange: "25-34" } },
      { title: "Set de 6 bocaux hermétiques", description: "Verre borosilicate et bambou pour un garde-manger organisé.", category: "Cuisine & gastronomie", priceCents: 3990, imageUrl: img("bocaux"), stock: 350, targetAudience: { gender: "mixed", ageRange: "25-34" } },
      { title: "Tapis de jeu réversible", description: "Mousse épaisse sans phtalates, imperméable, motifs doux.", category: "Bébé & enfants", priceCents: 6990, imageUrl: img("tapisjeu"), stock: 200, targetAudience: { gender: "female", ageRange: "25-34" } },
      { title: "Diffuseur d’huiles essentielles", description: "Ultrasons, céramique, silencieux pour la chambre.", category: "Santé & bien-être", priceCents: 3290, imageUrl: img("diffuseur"), stock: 300, targetAudience: { gender: "female", ageRange: "35-44" } },
    ],
  },
];

export function mockShopTemplate(key: string): MockShopTemplate {
  return MOCK_SHOPS.find((s) => s.key === key) ?? MOCK_SHOPS[0]!;
}

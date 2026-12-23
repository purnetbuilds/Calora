import { PRODUCTS_BY_ID, type Avoid, type Product } from "./products";

/** How each tin looks. What it costs and contains lives in products.ts, because the server reads that. */
export interface Tin {
  /** Short name used in links (/shop#lemon) and picture names. */
  id: string;
  productId: string;
  /** The name, split where it breaks onto a second line. */
  title: [string, string];
  line: string;
  isNew: boolean;
  /** Four kinds of cookie in the tin: picture, then name. The first is the star. */
  cookies: [string, string][];
  colors: {
    bg: [string, string];
    ink: string;
    title: string;
    lid: [string, string];
    onLid: string;
    sauce: [string, string, string];
    sticker: [string, string];
  };
  /** Pictures Home throws around. */
  show: {
    /** Twelve pieces that land around the open tin. */
    pieces: string[];
    /** Blurred pieces close to the viewer. */
    near: string[];
    /** The shower when the tin opens or is tapped. */
    shower: string[];
  };
}

export const TINS: Tin[] = [
  {
    id: "raspberry", productId: "tin-raspberry",
    title: ["Raspberry", "Heart"], line: "Shortbread hearts, sticky raspberry centers.", isNew: true,
    cookies: [["r-heart", "Jam heart"], ["r-round", "Raspberry shortbread"], ["r-snow", "Snowball"], ["r-sugar", "Sugar square"]],
    colors: {
      bg: ["#F05587", "#D01F5C"], ink: "#FFF4E6", title: "#FFF4E6", lid: ["#FFA9C2", "#F0608F"], onLid: "#7C0329",
      sauce: ["#8E0B38", "#C21F57", "#FF7BA3"], sticker: ["#FFD62E", "#6B0226"],
    },
    show: {
      pieces: ["r-heart", "r-round", "r-snow", "r-sugar", "f-rasp", "r-snow", "f-rasp", "r-round", "r-snow", "f-rasp", "r-sugar", "r-heart"],
      near: ["near-f-rasp", "near-f-rasp", "near-f-rasp"],
      shower: ["f-rasp", "f-rasp", "r-heart", "f-crumb", "f-rasp", "r-snow"],
    },
  },
  {
    id: "blueberry", productId: "tin-blueberry",
    title: ["Blueberry", "Thumbprint"], line: "Buttery little rounds, jammy in the middle.", isNew: false,
    cookies: [["b-thumb", "Jam thumbprint"], ["b-round", "Blueberry shortbread"], ["b-snow", "Snowball"], ["b-flower", "Butter flower"]],
    colors: {
      bg: ["#6A5AE0", "#3424A0"], ink: "#FFF4E6", title: "#FFF4E6", lid: ["#B9AEFF", "#7F70EA"], onLid: "#1E1263",
      sauce: ["#170B52", "#3A1F96", "#8C7BFF"], sticker: ["#FFD62E", "#1E1263"],
    },
    show: {
      pieces: ["b-thumb", "b-round", "b-snow", "b-flower", "f-blue", "b-snow", "f-blue", "b-thumb", "b-snow", "f-blue", "b-flower", "b-round"],
      near: ["near-f-blue", "near-f-blue", "near-f-blue"],
      shower: ["f-blue", "f-blue", "b-flower", "f-blue", "f-crumb", "b-snow"],
    },
  },
  {
    id: "matcha", productId: "tin-matcha",
    title: ["Matcha", "Crinkle"], line: "Crackly on top, soft in the middle.", isNew: true,
    cookies: [["m-crinkle", "Matcha crinkle"], ["m-round", "Matcha shortbread"], ["m-check", "Checkerboard"], ["m-leaf", "Iced leaf"]],
    colors: {
      bg: ["#E6EDB9", "#B3CB6C"], ink: "#24390B", title: "#2F4A10", lid: ["#8DAE45", "#567820"], onLid: "#FFF6DE",
      sauce: ["#4F6E1D", "#7C9E37", "#D3E398"], sticker: ["#D81B57", "#FFF4E6"],
    },
    show: {
      pieces: ["m-crinkle", "m-check", "m-leaf", "m-round", "m-leaf", "m-crinkle", "m-leaf", "m-check", "m-round", "m-leaf", "m-leaf", "m-crinkle"],
      near: ["near-m-leaf", "near-m-leaf", "near-m-leaf"],
      shower: ["m-leaf", "m-check", "m-leaf", "m-crinkle", "f-crumb", "m-leaf"],
    },
  },
  {
    id: "lemon", productId: "tin-lemon",
    title: ["Lemon", "Star"], line: "Crisp little stars, sunny and a bit sharp.", isNew: false,
    cookies: [["l-star", "Iced star"], ["l-round", "Lemon shortbread"], ["l-swirl", "Curd swirl"], ["l-slice", "Lemon slice"]],
    colors: {
      bg: ["#FFD84A", "#F2AC05"], ink: "#4A2200", title: "#4A2200", lid: ["#FFF1A6", "#FFD02E"], onLid: "#6B3600",
      sauce: ["#E08A00", "#FFC61A", "#FFF3A8"], sticker: ["#D81B57", "#FFF4E6"],
    },
    show: {
      pieces: ["l-star", "l-slice", "l-swirl", "l-round", "f-lemon", "l-swirl", "l-star", "l-slice", "l-round", "f-lemon", "l-star", "l-swirl"],
      near: ["near-f-lemon", "near-f-lemon", "near-f-lemon"],
      shower: ["f-lemon", "l-star", "f-lemon", "f-crumb", "l-slice", "f-lemon"],
    },
  },
  {
    id: "choc", productId: "tin-choc",
    title: ["Choco", "Roll"], line: "Thin, crisp rolls, dipped in dark chocolate.", isNew: false,
    cookies: [["c-roll", "Dipped roll"], ["c-chunk", "Chocolate chunk"], ["c-round", "Cocoa shortbread"], ["c-sand", "Cream sandwich"]],
    colors: {
      bg: ["#6B2C1B", "#2E0F09"], ink: "#FFE4E1", title: "#FFC58F", lid: ["#A35536", "#6E2F1B"], onLid: "#FFE4E1",
      sauce: ["#160503", "#3C160C", "#8A4A2F"], sticker: ["#FF8FB0", "#3A0F08"],
    },
    show: {
      pieces: ["c-roll", "c-chunk", "c-sand", "c-round", "f-choc", "f-nut", "f-choc", "c-sand", "f-nut", "f-choc", "c-chunk", "c-roll"],
      near: ["near-f-choc", "near-f-nut", "near-f-choc"],
      shower: ["f-choc", "f-nut", "c-roll", "f-choc", "f-nut", "c-chunk"],
    },
  },
];

export const tinPicture = (name: string) => `/tins/${name}.webp`;
export const tinName = (tin: Tin) => tin.title.join(" ");
export const tinProduct = (tin: Tin): Product => PRODUCTS_BY_ID.get(tin.productId)!;
export const tinById = (id: string) => TINS.find((t) => t.id === id);
export const tinByProduct = (productId: string) => TINS.find((t) => t.productId === productId);

/** The three things a shopper can leave out, in the order they are shown. */
export const ALLERGENS = ["nuts", "dairy", "gluten"] as const satisfies readonly Avoid[];
export type Allergen = (typeof ALLERGENS)[number];

export const allergensIn = (tin: Tin): Allergen[] => ALLERGENS.filter((a) => tinProduct(tin).contains.includes(a));
export const tinsWithout = (avoid: Iterable<Allergen>) => {
  const out = new Set(avoid);
  return TINS.filter((t) => !allergensIn(t).some((a) => out.has(a)));
};

/** "nuts, dairy and gluten" */
export const listWords = (words: readonly string[]) =>
  words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;

export const factLine = (tin: Tin) => {
  const has = allergensIn(tin);
  return has.length ? `Contains ${listWords(has)}.` : "No nuts, dairy or gluten.";
};

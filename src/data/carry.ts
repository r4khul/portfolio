/*
 * What I carry, every day.
 *
 * The desk at /carry lays these out at their real sizes, seen from above.
 * Images are the makers' own product shots (public/images/carry); the mirror
 * cube is built in 3D instead.
 */

export type CarryId = "macbook-air-m5" | "pixel-10a" | "nord-buds-3-pro" | "casio-ae-1200whd" | "mirror-cube";

export type CarryItem = {
  id: CarryId;
  role: string;
  maker: string;
  name: string;
  /** The model's short tag, shown beside the name. */
  tag: string;
  colour: { name: string; swatch: string };
  /** Footprint on the desk, seen from above, in centimetres. */
  size: { w: number; h: number };
  note: string;
  specs: { label: string; value: string }[];
};

export const carry: CarryItem[] = [
  {
    id: "macbook-air-m5",
    role: "Work machine",
    maker: "Apple",
    name: "MacBook Air",
    tag: "M5",
    colour: { name: "Midnight", swatch: "#2e3642" },
    size: { w: 30.41, h: 21.5 },
    note: "The main thing. Everything I build starts here.",
    specs: [
      { label: "Chip", value: "Apple M5" },
      { label: "Cores", value: "10 CPU · 10 GPU" },
      { label: "Memory", value: "24 GB unified" },
      { label: "Storage", value: "1 TB SSD" },
    ],
  },
  {
    id: "pixel-10a",
    role: "Phone",
    maker: "Google",
    name: "Pixel",
    tag: "10a",
    colour: { name: "Obsidian", swatch: "#2f3231" },
    size: { w: 7.3, h: 15.39 },
    note: "My everyday phone.",
    specs: [
      { label: "Chip", value: "Google Tensor G4" },
      { label: "Memory", value: "8 GB RAM" },
      { label: "Storage", value: "256 GB" },
    ],
  },
  {
    id: "nord-buds-3-pro",
    role: "Audio",
    maker: "OnePlus",
    name: "Nord Buds",
    tag: "3 Pro",
    colour: { name: "Starry Black", swatch: "#1f1f22" },
    size: { w: 6.2, h: 4.79 },
    note: "Calls, music, and quiet when I need it.",
    specs: [
      { label: "ANC", value: "Up to 49 dB" },
      { label: "Driver", value: "12.4 mm dynamic" },
      { label: "Link", value: "Bluetooth 5.4" },
    ],
  },
  {
    id: "casio-ae-1200whd",
    role: "Wrist",
    maker: "Casio",
    name: "AE-1200WHD",
    tag: "World Time",
    colour: { name: "Stainless steel", swatch: "#c7cace" },
    size: { w: 6.0, h: 8.91 },
    note: "No charging, no notifications. Just the time, here and around the world.",
    specs: [
      { label: "Battery", value: "10 years on a CR2025" },
      { label: "Water", value: "100 m resistant" },
      { label: "World time", value: "31 zones · 48 cities" },
    ],
  },
  {
    id: "mirror-cube",
    role: "Travel",
    maker: "Puzzle",
    name: "Mirror Cube",
    tag: "3×3",
    colour: { name: "Silver", swatch: "#c9ccd1" },
    size: { w: 5.7, h: 5.7 },
    note: "Goes everywhere with me. Every turn changes its shape, never its colour, so you solve it by feel.",
    specs: [
      { label: "Puzzle", value: "3×3 shape mod" },
      { label: "Size", value: "57 mm, solved" },
      { label: "Faces", value: "One colour, read by shape" },
    ],
  },
];

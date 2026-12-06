import type { Metadata } from "next";
import { Desk } from "@/components/carry/desk";
import { carry } from "@/data/carry";

const description =
  "Everything on my desk, every day: a Midnight MacBook Air M5, a Pixel 10a, OnePlus Nord Buds 3 Pro, a Casio AE-1200 world time watch and a mirror cube. Pick anything up.";

export const metadata: Metadata = {
  title: "Carry",
  description,
  alternates: { canonical: "/carry" },
  openGraph: {
    title: "Carry — What's on my desk",
    description,
    url: "/carry",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    creator: "@r4khul",
    title: "Carry — What's on my desk",
    description,
  },
};

export default function CarryPage() {
  return (
    <>
      {/* crawlable text twin of the desk, for readers without JS and for search */}
      <noscript>
        <h1>Carry</h1>
        <p>{description}</p>
        <ul>
          {carry.map((item) => (
            <li key={item.id}>
              {item.maker} {item.name} {item.tag}, {item.colour.name}:{" "}
              {item.specs.map((s) => `${s.label} ${s.value}`).join(", ")}
            </li>
          ))}
        </ul>
      </noscript>
      <Desk />
    </>
  );
}

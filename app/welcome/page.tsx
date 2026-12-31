import type { Metadata } from "next";
import { LandingPage } from "@/components/landing/landing-page";
import { PRICES } from "@/lib/site-info";

const title = "Loop – A calm habit tracker";
const description = "Build habits one day at a time, and drop the ones you want to stop. To-dos, water, sleep, mood and money fit in too. Free to use.";

// opengraph-image.png next to this file is the picture shown with shared links.
export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, siteName: "Loop", type: "website" },
  twitter: { card: "summary_large_image" },
};

/** What signed-out visitors see at "/" (middleware.ts). */
export default function WelcomePage() {
  return <LandingPage monthlyPrice={PRICES.month} />;
}

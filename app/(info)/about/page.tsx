import type { Metadata } from "next";
import { AboutContent } from "@/components/info/about-content";

export const metadata: Metadata = { title: "Loop – About" };

export default function AboutPage() {
  return <AboutContent />;
}

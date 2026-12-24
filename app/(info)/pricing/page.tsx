import type { Metadata } from "next";
import { PricingContent } from "@/components/info/pricing-content";

export const metadata: Metadata = { title: "Loop – Pricing" };

export default function PricingPage() {
  return <PricingContent />;
}

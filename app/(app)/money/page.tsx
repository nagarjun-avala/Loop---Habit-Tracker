import type { Metadata } from "next";
import { MoneyView } from "@/components/money/money-view";

export const metadata: Metadata = { title: "Loop – Money" };

export default function MoneyPage() {
  return <MoneyView />;
}

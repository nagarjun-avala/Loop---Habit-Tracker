import type { Metadata } from "next";
import { ContactContent } from "@/components/info/contact-content";

export const metadata: Metadata = { title: "Loop – Contact" };

export default function ContactPage() {
  return <ContactContent />;
}

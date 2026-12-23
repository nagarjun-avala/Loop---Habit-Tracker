import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Devanagari, Noto_Sans_Telugu, Space_Grotesk } from "next/font/google";
import { LanguageProvider } from "@/components/language-provider";
import { ServiceWorker } from "@/components/pwa/service-worker";
import { ThemeProvider } from "@/components/theme-provider";
import { AuthProvider } from "@/lib/auth-context";
import { LANGUAGE_KEY } from "@/lib/i18n";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const grotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-grotesk" });
// Hindi and Telugu letters. Downloaded only when that language is on (globals.css puts them in the font stack).
const devanagari = Noto_Sans_Devanagari({ subsets: ["devanagari"], variable: "--font-devanagari", preload: false, adjustFontFallback: false });
const telugu = Noto_Sans_Telugu({ subsets: ["telugu"], variable: "--font-telugu", preload: false, adjustFontFallback: false });

// Pages arrive in English. For someone who reads another language, keep the page blank for the moment it takes the browser to put
// that language in (components/language-provider.tsx), instead of flashing English. The timer is a way out if that never happens.
const LANGUAGE_SCRIPT = `(function(){try{var l=localStorage.getItem("${LANGUAGE_KEY}")||(navigator.language||"").toLowerCase().split("-")[0];if(l==="hi"||l==="te"){var d=document.documentElement;d.lang=l;d.setAttribute("data-language-pending","");setTimeout(function(){d.removeAttribute("data-language-pending")},4000)}}catch(e){}})()`;

export const metadata: Metadata = {
  title: "Loop – Today",
  description: "A calm habit tracker.",
  applicationName: "Loop",
  // iPhone and iPad: the name under the home-screen icon, and full screen when opened from there
  appleWebApp: { capable: true, title: "Loop", statusBarStyle: "default" },
};

// the browser's own bars (Android, installed window title bar) match the page
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F6F4EE" },
    { media: "(prefers-color-scheme: dark)", color: "#121614" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${inter.variable} ${grotesk.variable} ${devanagari.variable} ${telugu.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: LANGUAGE_SCRIPT }} />
      </head>
      <body>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <AuthProvider>
            <LanguageProvider>{children}</LanguageProvider>
          </AuthProvider>
          <ServiceWorker />
        </ThemeProvider>
      </body>
    </html>
  );
}

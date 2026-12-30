import animate from "tailwindcss-animate";
import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-inter)", "var(--font-indic)", "sans-serif"],
        display: ["var(--font-grotesk)", "var(--font-indic)", "sans-serif"],
      },
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        card: { DEFAULT: "var(--card)", foreground: "var(--foreground)" },
        primary: { DEFAULT: "var(--primary)", foreground: "var(--primary-foreground)" },
        secondary: { DEFAULT: "var(--secondary)", foreground: "var(--foreground)" },
        muted: { DEFAULT: "var(--muted)", foreground: "var(--muted-foreground)" },
        accent: { DEFAULT: "var(--accent)", foreground: "var(--accent-foreground)", border: "var(--accent-border)" },
        border: "var(--border)",
        input: "var(--input)",
        ring: "var(--ring)",
        success: "var(--success)",
        track: "var(--track)",
        dot: "var(--dot-empty)",
        check: "var(--check-border)",
        pause: { DEFAULT: "var(--pause)", foreground: "var(--pause-foreground)", border: "var(--pause-border)" },
        sidebar: { DEFAULT: "var(--sidebar)", border: "var(--sidebar-border)" },
      },
      borderRadius: { xl: "12px", "2xl": "16px", "3xl": "20px" },
    },
  },
  plugins: [animate],
};
export default config;

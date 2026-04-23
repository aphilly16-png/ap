import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // WCAG AA-compliant palette (tested ≥ 4.5:1 against ink/paper).
        ink: "#0B1020",
        paper: "#FFFFFF",
        muted: "#4B5563",
        brand: { DEFAULT: "#0F3D6E", fg: "#FFFFFF" },
        rag: {
          green: "#116638",
          amber: "#8A4B00",
          red:   "#8A1C1C",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
} satisfies Config;

import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        border: "var(--border)",
        sidebar: "var(--sidebar)",
        card: "var(--card)",
        accent: {
          DEFAULT: "#0284c7",
          hover: "#0369a1",
          light: "#e0f2fe",
          dark: "#075985"
        }
      },
    },
  },
  plugins: [],
};
export default config;

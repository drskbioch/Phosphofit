/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "var(--bg)", surface: "var(--surface)", "surface-2": "var(--surface-2)", line: "var(--line)",
        ink: "var(--ink)", muted: "var(--muted)", accent: "var(--accent)", "accent-ink": "var(--accent-ink)", "accent-soft": "var(--accent-soft)",
        good: "var(--good)", warn: "var(--warn)", bad: "var(--bad)",
      },
      fontFamily: { sans: ["Roboto", "Segoe UI", "system-ui", "-apple-system", "Arial", "sans-serif"], mono: ["JetBrains Mono", "ui-monospace", "Consolas", "monospace"] },
      maxWidth: { page: "1180px" },
    },
  },
  plugins: [],
};

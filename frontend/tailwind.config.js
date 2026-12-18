export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: { extend: { colors: {
    navy: "rgb(var(--navy) / <alpha-value>)", blue: "rgb(var(--blue) / <alpha-value>)", gold: "rgb(var(--gold) / <alpha-value>)",
    surface: "rgb(var(--surface) / <alpha-value>)", page: "rgb(var(--page) / <alpha-value>)", line: "rgb(var(--line) / <alpha-value>)",
    muted: "rgb(var(--muted) / <alpha-value>)", ink: "rgb(var(--ink) / <alpha-value>)",
    ok: "rgb(var(--ok) / <alpha-value>)", bad: "rgb(var(--bad) / <alpha-value>)", warn: "rgb(var(--warn) / <alpha-value>)", soft: "rgb(var(--soft) / <alpha-value>)",
  }, fontFamily: { sans: ["Plex", "Tahoma", "sans-serif"] } } },
};

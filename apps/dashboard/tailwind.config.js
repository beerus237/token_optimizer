/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx}", "./components/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#F5F6F8",
        surface: "#FFFFFF",
        line: "#E2E4E9",
        ink: "#12151C",
        muted: "#5B6270",
        navy: { DEFAULT: "#1B2A4A", 600: "#233A63", 700: "#152140" },
        amber: { DEFAULT: "#C88719", 100: "#F6E7CC", 600: "#A66F14" },
      },
      fontFamily: {
        sans: ["'IBM Plex Sans'", "system-ui", "sans-serif"],
        mono: ["'IBM Plex Mono'", "ui-monospace", "monospace"],
      },
      borderRadius: {
        DEFAULT: "8px",
      },
    },
  },
  plugins: [],
};

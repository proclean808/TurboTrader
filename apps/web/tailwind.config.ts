import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}"
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        bg: {
          base: "#0a0d12",
          panel: "#10151c",
          raised: "#161c25",
          border: "#1f2733"
        },
        fg: {
          primary: "#e6edf3",
          muted: "#7d8a9b",
          dim: "#4a5567"
        },
        accent: {
          green: "#22c55e",
          red: "#ef4444",
          amber: "#f59e0b",
          cyan: "#22d3ee",
          violet: "#a78bfa"
        }
      },
      fontFamily: {
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "Monaco", "Consolas", "monospace"]
      },
      boxShadow: {
        panel: "0 0 0 1px rgba(255,255,255,0.04), 0 1px 2px rgba(0,0,0,0.4)"
      }
    }
  },
  plugins: []
};

export default config;

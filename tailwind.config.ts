import type { Config } from "tailwindcss";
import tailwindcssAnimate from "tailwindcss-animate";

export default {
  darkMode: ["class"],
  content: ["./pages/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        panel: "hsl(var(--panel))",
        surface: "hsl(var(--surface))",
        "surface-subtle": "hsl(var(--surface-subtle))",
        "video-frame": "hsl(var(--video-frame))",
        overlay: "hsl(var(--overlay))",
        "border-strong": "hsl(var(--border-strong))",
        "sidebar-muted": "hsl(var(--sidebar-muted))",
        "sidebar-button": "hsl(var(--sidebar-button))",
        "sidebar-button-foreground": "hsl(var(--sidebar-button-foreground))",
        positive: "hsl(var(--positive))",
        "positive-soft": "hsl(var(--positive-soft))",
        "chart-bg": "hsl(var(--chart-bg))",
        notification: "hsl(var(--notification))",
        danger: "hsl(var(--danger))",
        "danger-soft": "hsl(var(--danger-soft))",
        success: "hsl(var(--success))",
        "success-soft": "hsl(var(--success-soft))",
        "success-ring": "hsl(var(--success-ring))",
        "brand-dot": "hsl(var(--brand-dot))",
        "tag-auto": "hsl(var(--tag-auto))",
        "tag-static": "hsl(var(--tag-static))",
        "tag-ab": "hsl(var(--tag-ab))",
        timeline: "hsl(var(--timeline))",
        "timeline-track": "hsl(var(--timeline-track))",
        "timeline-outline": "hsl(var(--timeline-outline))",
        "timeline-main": "hsl(var(--timeline-main))",
        "timeline-auto-block": "hsl(var(--timeline-auto-block))",
        "timeline-static-block": "hsl(var(--timeline-static-block))",
        "timeline-static-card": "hsl(var(--timeline-static-card))",
        "timeline-static-outline": "hsl(var(--timeline-static-outline))",
        "timeline-ab-block": "hsl(var(--timeline-ab-block))",
        "timeline-ab-card": "hsl(var(--timeline-ab-card))",
        marker: "hsl(var(--marker))",
        "marker-foreground": "hsl(var(--marker-foreground))",
        sidebar: {
          DEFAULT: "hsl(var(--sidebar-background))",
          foreground: "hsl(var(--sidebar-foreground))",
          primary: "hsl(var(--sidebar-primary))",
          "primary-foreground": "hsl(var(--sidebar-primary-foreground))",
          accent: "hsl(var(--sidebar-accent))",
          "accent-foreground": "hsl(var(--sidebar-accent-foreground))",
          border: "hsl(var(--sidebar-border))",
          ring: "hsl(var(--sidebar-ring))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      boxShadow: {
        soft: "var(--shadow-soft)",
        modal: "var(--shadow-modal)",
      },
      gridTemplateColumns: {
        13: "repeat(13, minmax(0, 1fr))",
      },
      keyframes: {
        "accordion-down": {
          from: {
            height: "0",
          },
          to: {
            height: "var(--radix-accordion-content-height)",
          },
        },
        "accordion-up": {
          from: {
            height: "var(--radix-accordion-content-height)",
          },
          to: {
            height: "0",
          },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
      },
    },
  },
  plugins: [tailwindcssAnimate],
} satisfies Config;

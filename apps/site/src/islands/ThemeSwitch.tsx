import { useEffect, useState } from "react";

// DESIGN.md Navigation: the theme follows the system by default. The switch overrides it and
// remembers the choice on this device only (localStorage, never sent anywhere).
type ThemeChoice = "system" | "light" | "dark";

const THEME_STORAGE_KEY = "jontro-theme";

const NEXT: Record<ThemeChoice, ThemeChoice> = { system: "light", light: "dark", dark: "system" };
const DESCRIPTION: Record<ThemeChoice, string> = {
  system: "follows your system",
  light: "light",
  dark: "dark",
};

function readChoice(): ThemeChoice {
  const stored = localStorage.getItem(THEME_STORAGE_KEY);
  return stored === "light" || stored === "dark" ? stored : "system";
}

function applyChoice(choice: ThemeChoice): void {
  if (choice === "system") {
    localStorage.removeItem(THEME_STORAGE_KEY);
    delete document.documentElement.dataset.theme;
  } else {
    localStorage.setItem(THEME_STORAGE_KEY, choice);
    document.documentElement.dataset.theme = choice;
  }
}

function ThemeIcon({ choice }: { choice: ThemeChoice }) {
  const common = {
    "aria-hidden": true,
    width: 18,
    height: 18,
    viewBox: "0 0 18 18",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round",
    // The header is tighter on the smallest phones (D-087).
    className: "max-[380px]:size-4",
  } as const;
  if (choice === "light") {
    return (
      <svg {...common}>
        <circle cx="9" cy="9" r="3.5" />
        <path d="M9 1.5v2M9 14.5v2M1.5 9h2M14.5 9h2M3.7 3.7l1.4 1.4M12.9 12.9l1.4 1.4M3.7 14.3l1.4-1.4M12.9 5.1l1.4-1.4" />
      </svg>
    );
  }
  if (choice === "dark") {
    return (
      <svg {...common}>
        <path d="M15 11.2A6.5 6.5 0 0 1 6.8 3a6.5 6.5 0 1 0 8.2 8.2Z" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="9" cy="9" r="6.5" />
      <path d="M9 2.5v13" />
      <path d="M9 2.5a6.5 6.5 0 0 1 0 13Z" fill="currentColor" />
    </svg>
  );
}

export function ThemeSwitch() {
  const [choice, setChoice] = useState<ThemeChoice>("system");

  useEffect(() => {
    setChoice(readChoice());
  }, []);

  return (
    // The rail header button (DESIGN.md Navigation). Amber focus ring on the dark rail.
    <button
      type="button"
      className="inline-flex h-11 min-w-11 items-center justify-center border border-header-edge bg-transparent px-2.5 text-header-fg transition-colors hover:bg-header-edge-soft focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus-on-dark"
      aria-label={`Theme: ${DESCRIPTION[choice]}. Switch theme`}
      data-theme-choice={choice}
      onClick={() => {
        const next = NEXT[choice];
        applyChoice(next);
        setChoice(next);
      }}
    >
      <ThemeIcon choice={choice} />
    </button>
  );
}

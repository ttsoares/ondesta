"use client";

import { useEffect } from "react";

const set = (dark: boolean) => {
  const root = document.documentElement;
  root.classList.toggle("dark", dark);
  root.classList.toggle("light", !dark); // components/InfiniteGrid.tsx reads both classes
};

// Light/dark switch. Which icon and label show is pure CSS (dark: variant), so server and client HTML match.
export function ThemeToggle() {
  // same rule as the head script in layout.tsx: when React renders <html> in the browser (e.g. after a
  // server error) it drops the class the script set, so set it again
  useEffect(() => {
    let t = null;
    try {
      t = localStorage.getItem("tema");
    } catch {}
    set(t === "dark" || (t !== "light" && matchMedia("(prefers-color-scheme: dark)").matches));
  }, []);
  const toggle = () => {
    const dark = !document.documentElement.classList.contains("dark");
    set(dark);
    try {
      localStorage.setItem("tema", dark ? "dark" : "light");
    } catch {} // private mode: the switch still works for this page
  };
  const icon = "h-6 w-6 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]";
  return (
    <button type="button" onClick={toggle} className="ml-auto inline-flex h-11 w-11 items-center justify-center rounded-md hover:bg-tinta/10">
      <span className="sr-only dark:hidden">Ativar modo escuro</span>
      <span className="sr-only hidden dark:inline">Ativar modo claro</span>
      {/* moon: shown in light mode */}
      <svg aria-hidden viewBox="0 0 24 24" className={`${icon} dark:hidden`}>
        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
      </svg>
      {/* sun: shown in dark mode */}
      <svg aria-hidden viewBox="0 0 24 24" className={`${icon} hidden dark:block`}>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </svg>
    </button>
  );
}

"use client";

// Light/dark switch. Which icon and label show is pure CSS (dark: variant), so server and client HTML match.
export function ThemeToggle() {
  const toggle = () => {
    const root = document.documentElement;
    const dark = !root.classList.contains("dark");
    root.classList.toggle("dark", dark);
    root.classList.toggle("light", !dark); // components/InfiniteGrid.tsx reads both classes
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

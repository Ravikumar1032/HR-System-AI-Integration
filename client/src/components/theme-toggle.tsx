// import { Moon, Sun } from "lucide-react";
// import { Button } from "@/components/ui/button";
import { useEffect } from "react";

// ── Theme toggle COMMENTED OUT — light mode only for now ──────────────────
// Uncomment and restore the original toggle logic when dark mode is needed.
export function ThemeToggle() {
  // Force light mode on mount
  useEffect(() => {
    document.documentElement.classList.remove("dark");
    localStorage.setItem("theme", "light");
  }, []);

  // Toggle button hidden — render nothing
  return null;

  /* ── Original toggle (uncomment to restore) ──────────────────────────────
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem("theme");
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const dark = stored === "dark" || (!stored && prefersDark);
    setIsDark(dark);
    document.documentElement.classList.toggle("dark", dark);
  }, []);

  const toggle = () => {
    const next = !isDark;
    setIsDark(next);
    localStorage.setItem("theme", next ? "dark" : "light");
    document.documentElement.classList.toggle("dark", next);
  };

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={toggle}
      data-testid="button-theme-toggle"
      title="Toggle theme"
    >
      {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
    </Button>
  );
  ──────────────────────────────────────────────────────────────────────── */
}

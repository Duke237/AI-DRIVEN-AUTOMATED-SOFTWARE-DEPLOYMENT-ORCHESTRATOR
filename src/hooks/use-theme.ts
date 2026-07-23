import { useEffect, useState } from "react";

export function useTheme() {
  const [dark, setDark] = useState<boolean>(false);

  useEffect(() => {
    const saved = typeof localStorage !== "undefined" ? localStorage.getItem("autopilot-theme") : null;
    const prefersDark =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-color-scheme: dark)").matches;
    const initial = saved ? saved === "dark" : !!prefersDark;
    setDark(initial);
    document.documentElement.classList.toggle("dark", initial);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    if (typeof localStorage !== "undefined") {
      localStorage.setItem("autopilot-theme", dark ? "dark" : "light");
    }
  }, [dark]);

  return { dark, toggle: () => setDark((d) => !d), setDark };
}

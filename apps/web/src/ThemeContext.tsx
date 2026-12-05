import { createContext, useContext, useState, type ReactNode } from "react";

export type Theme = "light" | "dark";

const THEME_STORAGE_KEY = "factory-voice-theme";
const DARK_THEME_STYLE_ID = "factory-voice-dark-theme";

interface ThemeContextValue {
  theme: Theme;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function readInitialTheme(): Theme {
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === "light"
      ? "light"
      : "dark";
  } catch (error) {
    console.error("Could not read the saved color theme.", error);
    return "dark";
  }
}

export function applyTheme(theme: Theme, darkThemeCss: string) {
  document.documentElement.dataset.theme = theme;

  const existingStyle = document.getElementById(DARK_THEME_STYLE_ID);
  if (theme === "light") {
    existingStyle?.remove();
    return;
  }
  if (existingStyle) return;

  const style = document.createElement("style");
  style.id = DARK_THEME_STYLE_ID;
  style.textContent = darkThemeCss;
  document.head.append(style);
}

interface ThemeProviderProps {
  children: ReactNode;
  darkThemeCss: string;
  initialTheme: Theme;
}

export function ThemeProvider({
  children,
  darkThemeCss,
  initialTheme,
}: ThemeProviderProps) {
  const [theme, setTheme] = useState(initialTheme);

  const toggleTheme = () => {
    const nextTheme = theme === "dark" ? "light" : "dark";
    applyTheme(nextTheme, darkThemeCss);
    setTheme(nextTheme);

    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch (error) {
      console.error("Could not save the color theme preference.", error);
    }
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider.");
  }
  return context;
}

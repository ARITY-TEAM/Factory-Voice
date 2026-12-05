import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import App from "./App";
import { LanguageProvider } from "./LanguageContext";
import { applyTheme, readInitialTheme, ThemeProvider } from "./ThemeContext";
import darkThemeCss from "./dark-theme.css?inline";
import "./styles.css";
import "./landing/landing.css";

const initialTheme = readInitialTheme();
applyTheme(initialTheme, darkThemeCss);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider darkThemeCss={darkThemeCss} initialTheme={initialTheme}>
      <LanguageProvider>
        <App />
      </LanguageProvider>
    </ThemeProvider>
  </StrictMode>,
);

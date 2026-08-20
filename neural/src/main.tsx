import React from "react";
import ReactDOM from "react-dom/client";
import App, { GlobalErrorBoundary } from "./App";
import "./App.css";

import { ThemeProvider } from "./core/ThemeContext";

console.log("NEURAL APP MOUNTED - main.tsx");

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <GlobalErrorBoundary>
      <ThemeProvider>
        <App />
      </ThemeProvider>
    </GlobalErrorBoundary>
  </React.StrictMode>,
);

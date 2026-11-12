import React from "react";
import ReactDOM from "react-dom/client";
import App from "@/App";
// Order matters: tokens first, then the reset, then the base theme.
import "@/Styles/Variables.css";
import "@/Styles/Globals.css";
import "@/Styles/Theme.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

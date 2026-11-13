import React from "react";
import ReactDOM from "react-dom/client";
import App from "@/App";
// Order matters: tokens first, then the reset, then the base theme.
import "@/styles/Variables.css";
import "@/styles/Globals.css";
import "@/styles/Theme.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

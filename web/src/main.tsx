import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/500.css";
import "@fontsource/be-vietnam-pro/600.css";
import "@fontsource/be-vietnam-pro/700.css";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/600.css";
import "./index.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { LangProvider } from "./i18n";
import { AppShell } from "./routes/AppShell";
import { Contain } from "./routes/Contain";
import { Home } from "./routes/Home";
import { Intake } from "./routes/Intake";
import { Protect } from "./routes/Protect";
import { Report } from "./routes/Report";
import { Staff } from "./routes/Staff";
import { WhoLooked } from "./routes/WhoLooked";
import { CaseProvider } from "./state/case";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <LangProvider>
      <CaseProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/app" element={<AppShell />}>
              <Route index element={<Navigate to="intake" replace />} />
              <Route path="intake" element={<Intake />} />
              <Route path="contain" element={<Contain />} />
              <Route path="report" element={<Report />} />
              <Route path="protect" element={<Protect />} />
              <Route path="access" element={<WhoLooked />} />
            </Route>
            <Route path="/staff" element={<Staff />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </CaseProvider>
    </LangProvider>
  </StrictMode>,
);

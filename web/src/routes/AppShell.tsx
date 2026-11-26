import { ArrowUpRight, Eye } from "lucide-react";
import { useEffect, useRef } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import { useI18n, type Key } from "../i18n";
import { useCase } from "../state/case";
import { LangToggle, Loading, ResetButton } from "../components/ui";

// The victim's clock: four stages in time order, then "Who looked". Order carries meaning, so they are numbered.
const STAGES = [
  { path: "intake", label: "stage.intake", when: "stage.intake.when" },
  { path: "contain", label: "stage.contain", when: "stage.contain.when" },
  { path: "report", label: "stage.report", when: "stage.report.when" },
  { path: "protect", label: "stage.protect", when: "stage.protect.when" },
] as const satisfies readonly { path: string; label: Key; when: Key }[];

const RAIL: Record<string, { body: Key; note: Key }> = {
  intake: { body: "rail.intake", note: "rail.intake.note" },
  contain: { body: "rail.contain", note: "rail.contain.note" },
  report: { body: "rail.report", note: "rail.report.note" },
  protect: { body: "rail.protect", note: "rail.protect.note" },
  access: { body: "rail.access", note: "rail.access.note" },
};

function StageNav() {
  const { t } = useI18n();
  return (
    <nav aria-label="stages" className="flex items-stretch gap-1 border-b border-line bg-card px-2 pt-1">
      {STAGES.map((stage, index) => (
        <NavLink
          key={stage.path}
          to={stage.path}
          aria-label={`${index + 1}. ${t(stage.label)} (${t(stage.when)})`}
          className={({ isActive }) =>
            `flex flex-auto items-baseline justify-center gap-1 border-b-2 px-1 pb-2 pt-1.5 transition-colors ${
              isActive ? "border-stamp" : "border-transparent hover:border-line"
            }`
          }
        >
          {({ isActive }) => (
            <>
              <span className={`font-mono text-[10.5px] ${isActive ? "text-stamp" : "text-ink-3"}`}>{index + 1}</span>
              <span
                className={`whitespace-nowrap text-[12.5px] font-semibold ${isActive ? "text-ink" : "text-ink-2"}`}
              >
                {t(stage.label)}
              </span>
            </>
          )}
        </NavLink>
      ))}
      <NavLink
        to="access"
        aria-label={t("stage.access")}
        title={t("stage.access")}
        className={({ isActive }) =>
          `flex w-11 shrink-0 flex-col items-center justify-center border-b-2 pb-1 ${
            isActive ? "border-stamp text-stamp" : "border-transparent text-ink-2 hover:text-ink"
          }`
        }
      >
        <Eye size={18} aria-hidden />
      </NavLink>
    </nav>
  );
}

export function AppShell() {
  const { t } = useI18n();
  const { caseView } = useCase();
  const location = useLocation();
  const current = location.pathname.split("/")[2] ?? "intake";
  const rail = RAIL[current] ?? RAIL.intake;
  const whenKey = STAGES.find((s) => s.path === current)?.when;
  const mainRef = useRef<HTMLElement>(null);

  // The phone's content area is its own scroller, so reset it whenever the stage changes.
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [current]);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[1fr_auto_1fr] lg:items-center lg:gap-10 lg:px-10 lg:py-8">
      {/* Presenter rail: explains how this stage connects. Hidden on small screens. */}
      <aside className="hidden max-w-sm justify-self-end lg:block">
        <Link to="/" className="eyebrow hover:text-ink">
          ← {t("app.home")}
        </Link>
        <h1 className="mt-3 text-3xl font-semibold">{t("app.title")}</h1>
        <p className="mt-1 text-sm text-ink-3">{t("app.tag")}</p>
        <div className="mt-8 border-l-2 border-stamp pl-4">
          <p className="eyebrow">{t("rail.title")}</p>
          <p className="mt-2 text-[15px] leading-relaxed text-ink">{t(rail.body)}</p>
          <p className="mt-3 text-sm leading-relaxed text-ink-2">{t(rail.note)}</p>
        </div>
        <div className="mt-8 flex flex-wrap items-center gap-2">
          <LangToggle />
          <ResetButton />
        </div>
      </aside>

      {/* Phone frame on wide screens; full screen on phones. Children use absolute, never fixed. */}
      <div className="relative mx-auto flex h-dvh w-full flex-col overflow-hidden bg-paper sm:my-6 sm:h-[820px] sm:w-[400px] sm:rounded-[46px] sm:border-[10px] sm:border-ink sm:shadow-[0_30px_80px_-30px_rgba(27,30,46,0.45)] lg:my-0">
        <header className="flex items-center justify-between gap-2 bg-card px-4 pb-2 pt-4">
          <div className="min-w-0">
            <p className="font-mono text-[11px] text-ink-3">{caseView?.case_id ?? "…"}</p>
            <p className="truncate text-sm font-semibold">{t("app.title")}</p>
          </div>
          <div className="flex items-center gap-2 lg:hidden">
            <LangToggle compact />
          </div>
        </header>
        <StageNav />
        <main ref={mainRef} className="relative flex-1 overflow-y-auto">
          {caseView ? (
            <div key={current} className="fade-in px-4 pb-8 pt-4">
              {whenKey && <p className="eyebrow mb-1 text-stamp">{t(whenKey)}</p>}
              <Outlet />
            </div>
          ) : (
            <Loading />
          )}
        </main>
      </div>

      <aside className="hidden justify-self-start lg:block">
        <Link to="/staff" className="btn-quiet inline-flex items-center gap-1.5 px-3 py-2 text-sm">
          {t("app.staff")}
          <ArrowUpRight size={15} aria-hidden />
        </Link>
      </aside>
    </div>
  );
}

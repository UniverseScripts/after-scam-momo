import { ArrowRight, FlaskConical, MonitorCog, Smartphone, Wrench } from "lucide-react";
import { Link } from "react-router";
import { LangToggle, ResetButton } from "../components/ui";
import { useI18n, type Key } from "../i18n";

const LINES: { when: Key; line: Key }[] = [
  { when: "home.line1.when", line: "home.line1" },
  { when: "home.line2.when", line: "home.line2" },
  { when: "home.line3.when", line: "home.line3" },
];

export function Home() {
  const { t } = useI18n();
  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col px-5 py-6 sm:px-8">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span aria-hidden className="seal-band size-6 rounded-md" />
          <span className="font-display text-[15px] font-semibold">{t("app.title")}</span>
        </div>
        <div className="flex items-center gap-2">
          <ResetButton />
          <LangToggle />
        </div>
      </header>

      <main className="grid flex-1 items-center gap-12 py-10 lg:grid-cols-[1.25fr_1fr]">
        <section>
          <p className="eyebrow">{t("home.eyebrow")}</p>
          {/* The thesis is the victim's clock: three time windows, three jobs. */}
          <ol className="mt-6 space-y-5">
            {LINES.map(({ when, line }, index) => (
              <li key={line} className="grid grid-cols-[2.25rem_1fr] gap-x-3">
                <span className="row-span-2 mt-1 font-mono text-sm text-stamp">{index + 1}</span>
                <span className="font-mono text-xs uppercase tracking-wide text-ink-3">{t(when)}</span>
                <span className="font-display text-[clamp(1.75rem,4.2vw,3.1rem)] font-semibold leading-[1.18] tracking-tight">
                  {t(line)}
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-8 max-w-xl text-[15px] leading-relaxed text-ink-2">{t("home.lede")}</p>
        </section>

        <section className="space-y-3">
          <Link to="/app/intake" className="card group flex items-start gap-4 p-5 transition-colors hover:border-stamp">
            <Smartphone size={22} className="mt-0.5 shrink-0 text-stamp" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2 text-[16px] font-semibold">
                {t("home.victim")}
                <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" aria-hidden />
              </span>
              <span className="mt-1 block text-[13.5px] leading-snug text-ink-2">{t("home.victim.sub")}</span>
            </span>
          </Link>
          <Link to="/staff" className="card group flex items-start gap-4 p-5 transition-colors hover:border-stamp">
            <MonitorCog size={22} className="mt-0.5 shrink-0 text-stamp" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2 text-[16px] font-semibold">
                {t("home.staff")}
                <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" aria-hidden />
              </span>
              <span className="mt-1 block text-[13.5px] leading-snug text-ink-2">{t("home.staff.sub")}</span>
            </span>
          </Link>

          <div className="rounded-[14px] border border-dashed border-line p-5">
            <p className="text-[14px] font-semibold">{t("home.truth")}</p>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <div>
                <p className="flex items-center gap-1.5 text-[12px] font-semibold text-safe">
                  <Wrench size={13} aria-hidden />
                  {t("home.real")}
                </p>
                <ul className="mt-1.5 space-y-1 text-[12.5px] leading-snug text-ink-2">
                  {(["home.real.1", "home.real.2", "home.real.3", "home.real.4"] as const).map((k) => (
                    <li key={k}>{t(k)}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="flex items-center gap-1.5 text-[12px] font-semibold text-caution">
                  <FlaskConical size={13} aria-hidden />
                  {t("home.sim")}
                </p>
                <ul className="mt-1.5 space-y-1 text-[12.5px] leading-snug text-ink-2">
                  {(["home.sim.1", "home.sim.2", "home.sim.3"] as const).map((k) => (
                    <li key={k}>{t(k)}</li>
                  ))}
                </ul>
              </div>
            </div>
            <p className="mt-4 text-[11.5px] text-ink-3">{t("home.data")}</p>
          </div>
        </section>
      </main>
    </div>
  );
}

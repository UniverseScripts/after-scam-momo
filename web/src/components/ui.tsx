import { FlaskConical, RotateCcw, TriangleAlert } from "lucide-react";
import { useState, type ReactNode } from "react";
import type { ErrorCode, Lang } from "../api/types";
import { useI18n } from "../i18n";
import { useCase } from "../state/case";

/** Amber hatched tag: this output or action is simulated. */
export function SimBadge({ kind = "ai" }: { kind?: "ai" | "action" | "planned" }) {
  const { t } = useI18n();
  const label = kind === "ai" ? t("badge.simulated") : kind === "action" ? t("badge.action") : t("badge.planned");
  const title =
    kind === "ai" ? t("badge.simulated.title") : kind === "action" ? t("badge.action.title") : t("badge.planned");
  return (
    <span
      title={title}
      className="sim-tag inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold"
    >
      <FlaskConical size={12} aria-hidden />
      {label}
    </span>
  );
}

export function LangToggle({ compact = false }: { compact?: boolean }) {
  const { lang, setLang, t } = useI18n();
  const options: Lang[] = ["vi", "en"];
  return (
    <div role="group" aria-label={t("app.lang")} className="inline-flex rounded-full border border-line bg-card p-0.5">
      {options.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={lang === option}
          onClick={() => setLang(option)}
          className={`rounded-full font-mono font-semibold uppercase transition-colors ${
            compact ? "px-2 py-0.5 text-[11px]" : "px-3 py-1 text-xs"
          } ${lang === option ? "bg-ink text-white" : "text-ink-2 hover:text-ink"}`}
        >
          {option}
        </button>
      ))}
    </div>
  );
}

export function ResetButton() {
  const { t } = useI18n();
  const { reset } = useCase();
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn-quiet inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
      onClick={async () => {
        await reset();
        setDone(true);
        window.setTimeout(() => setDone(false), 1800);
      }}
    >
      <RotateCcw size={13} aria-hidden />
      {done ? t("app.reset.done") : t("app.reset")}
    </button>
  );
}

export function ErrorNote({ code }: { code: ErrorCode | null }) {
  const { tc } = useI18n();
  if (!code) return null;
  return (
    <p role="alert" className="flex items-start gap-2 rounded-lg bg-alarm-soft px-3 py-2 text-sm text-alarm">
      <TriangleAlert size={16} className="mt-0.5 shrink-0" aria-hidden />
      {tc("error", code)}
    </p>
  );
}

export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-2 flex items-center justify-between gap-2">
      <h3 className="text-[15px] font-semibold">{children}</h3>
      {aside}
    </div>
  );
}

export function Loading() {
  const { t, tc } = useI18n();
  const { error } = useCase();
  if (error) return <p className="p-6 text-sm text-alarm">{tc("error", error)}</p>;
  return <p className="p-6 text-sm text-ink-3">{t("app.loading")}</p>;
}

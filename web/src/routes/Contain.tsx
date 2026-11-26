import { ArrowRight, Check, Lock, ShieldCheck, Timer } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { api } from "../api/client";
import type { ErrorCode, Step } from "../api/types";
import { ErrorNote, SimBadge } from "../components/ui";
import { useI18n } from "../i18n";
import { errorCode, useCase } from "../state/case";

export function useMinutesSince(iso: string): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);
  return Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000));
}

export function NeedIntake({ message }: { message: string }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  return (
    <div className="card space-y-3 p-5 text-center">
      <p className="text-sm text-ink-2">{message}</p>
      <button type="button" className="btn-primary px-4 py-2 text-sm" onClick={() => navigate("/app/intake")}>
        {t("contain.goIntake")}
      </button>
    </div>
  );
}

export function Contain() {
  const { t, tc } = useI18n();
  const { caseView, setCase } = useCase();
  const navigate = useNavigate();
  const [error, setError] = useState<ErrorCode | null>(null);
  const c = caseView!;
  const minutes = useMinutesSince(c.started_at);

  if (!c.intake_done) return <NeedIntake message={t("contain.needIntake")} />;

  const toggle = async (step: Step, done: boolean) => {
    setError(null);
    try {
      const checklist = await api.setStep(step.code, done);
      setCase({ ...c, checklist });
    } catch (err) {
      setError(errorCode(err));
    }
  };

  const done = c.checklist.filter((s) => s.done).length;
  const total = c.checklist.length;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-semibold">{t("contain.title")}</h2>
        <p className="mt-1 text-sm text-ink-2">{t("contain.lede")}</p>
        <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-ink px-2.5 py-1 font-mono text-[11px] text-white">
          <Timer size={12} aria-hidden />
          {t("contain.clock", { n: minutes })}
        </p>
      </div>

      <div>
        <p className="eyebrow mb-2">{t("contain.exposed")}</p>
        <ul className="flex flex-wrap gap-1.5">
          {c.exposures.map((ex) => (
            <li
              key={ex.code}
              className={`rounded-full px-2.5 py-1 text-[12px] font-medium ${
                ex.severity === "critical" ? "bg-alarm-soft text-alarm" : "bg-caution-soft text-caution"
              }`}
            >
              {tc("severity", ex.severity)} · {tc("exposure", ex.code)}
            </li>
          ))}
        </ul>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <p className="eyebrow">{t("contain.progress", { done, total })}</p>
        </div>
        <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-line" aria-hidden>
          <div className="h-full rounded-full bg-safe transition-all" style={{ width: `${(done / total) * 100}%` }} />
        </div>
        <ol className="space-y-2">
          {c.checklist.map((step, index) => (
            <li key={step.code} className={`card flex gap-3 p-3 ${step.done ? "border-safe/40 bg-safe-soft/40" : ""}`}>
              <span className="mt-0.5 w-5 shrink-0 text-center font-mono text-xs text-ink-3">{index + 1}</span>
              <div className="min-w-0 flex-1">
                <p className={`text-[13.5px] font-semibold ${step.done ? "text-ink-2 line-through decoration-ink-3/50" : ""}`}>
                  {tc("step", step.code)}
                </p>
                <p className="mt-0.5 text-[12px] leading-snug text-ink-2">{tc("step", `${step.code}.hint`)}</p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      step.owner === "momo" ? "bg-stamp-soft text-stamp" : "bg-paper text-ink-2"
                    }`}
                  >
                    {step.owner === "momo" ? t("contain.owner.momo") : t("contain.owner.victim")}
                  </span>
                  {step.simulated && <SimBadge kind="action" />}
                </div>
                {step.code === "lock_wallet" && (
                  <button
                    type="button"
                    disabled={step.done}
                    onClick={() => toggle(step, true)}
                    className="btn-primary mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
                  >
                    <Lock size={13} aria-hidden />
                    {step.done ? t("contain.walletLocked") : t("contain.lockWallet")}
                  </button>
                )}
              </div>
              {step.code !== "lock_wallet" && (
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={step.done}
                  aria-label={tc("step", step.code)}
                  onClick={() => toggle(step, !step.done)}
                  className={`flex size-7 shrink-0 items-center justify-center rounded-lg border-2 transition-colors ${
                    step.done ? "border-safe bg-safe text-white" : "border-line bg-card hover:border-safe"
                  }`}
                >
                  {step.done && <Check size={16} strokeWidth={3} aria-hidden />}
                </button>
              )}
            </li>
          ))}
        </ol>
      </div>

      <ErrorNote code={error} />
      {done === total && (
        <p className="flex items-start gap-2 rounded-xl bg-safe-soft p-3 text-[13px] text-safe">
          <ShieldCheck size={16} className="mt-0.5 shrink-0" aria-hidden />
          {t("contain.allDone")}
        </p>
      )}
      <p className="text-[11.5px] text-ink-3">{t("contain.source")}</p>
      <button
        type="button"
        onClick={() => navigate("/app/report")}
        className="btn-primary flex w-full items-center justify-center gap-2 px-4 py-3 text-sm"
      >
        {t("contain.next")}
        <ArrowRight size={16} aria-hidden />
      </button>
    </div>
  );
}

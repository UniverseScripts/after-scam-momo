import { ArrowRight, Check, Download, KeyRound, MessageSquareText, PhoneIncoming, ReceiptText } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { api } from "../api/client";
import type { ErrorCode, EvidenceKind, Fact } from "../api/types";
import { ErrorNote, SectionTitle, SimBadge } from "../components/ui";
import { useI18n } from "../i18n";
import { errorCode, useCase } from "../state/case";

const ICONS: Record<EvidenceKind, typeof PhoneIncoming> = {
  call_log: PhoneIncoming,
  chat: MessageSquareText,
  app_install: Download,
  otp_sms: KeyRound,
  receipt: ReceiptText,
};

// Facts worth showing right after reading; the victim's own profile is left out.
const SHOWN = [
  "scam_type",
  "total_amount",
  "transfer_1_amount",
  "transfer_2_amount",
  "receiving_account",
  "caller_number",
  "app_name",
  "link",
];

export function FactRow({ fact }: { fact: Fact }) {
  const { tc, factValue } = useI18n();
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line py-2 last:border-0">
      <dt className="text-[13px] text-ink-2">{tc("fact", fact.key)}</dt>
      <dd className="flex min-w-0 items-baseline gap-2 text-right">
        <span className="break-words text-[13.5px] font-medium">{factValue(fact)}</span>
        {fact.evidence_ids.length > 0 && (
          <span className="shrink-0 font-mono text-[10px] text-ink-3">{fact.evidence_ids.join(" ")}</span>
        )}
      </dd>
    </div>
  );
}

export function Intake() {
  const { t, tc, lang, time } = useI18n();
  const { caseView, setCase } = useCase();
  const navigate = useNavigate();
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(caseView!.evidence.filter((e) => e.included).map((e) => e.id)),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ErrorCode | null>(null);
  const c = caseView!;

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const read = async () => {
    setBusy(true);
    setError(null);
    try {
      setCase(await api.intake([...selected]));
    } catch (err) {
      setError(errorCode(err));
    } finally {
      setBusy(false);
    }
  };

  const facts = SHOWN.map((key) => c.facts.find((f) => f.key === key)).filter((f): f is Fact => Boolean(f));

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-semibold">{t("intake.title")}</h2>
        <p className="mt-1 text-sm text-ink-2">{t("intake.lede")}</p>
      </div>

      <fieldset className="space-y-2">
        <legend className="mb-2 flex w-full items-center justify-between">
          <span className="eyebrow">{t("intake.selected", { n: selected.size, total: c.evidence.length })}</span>
        </legend>
        {c.evidence.map((ev) => {
          const Icon = ICONS[ev.kind];
          const on = selected.has(ev.id);
          return (
            <label
              key={ev.id}
              className={`card flex cursor-pointer gap-3 p-3 transition-colors ${
                on ? "border-stamp/50" : "opacity-60 hover:opacity-90"
              }`}
            >
              <input type="checkbox" className="sr-only" checked={on} onChange={() => toggle(ev.id)} />
              <span
                aria-hidden
                className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border ${
                  on ? "border-stamp bg-stamp text-white" : "border-line bg-card"
                }`}
              >
                {on && <Check size={13} strokeWidth={3} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 text-[13px] font-semibold">
                  <Icon size={14} className="text-ink-2" aria-hidden />
                  {tc("evidence", ev.kind)}
                  <span className="ml-auto font-mono text-[10.5px] font-normal text-ink-3">
                    {ev.id} · {time(ev.at)}
                  </span>
                </span>
                <span className="mt-1 block whitespace-pre-line text-[12.5px] leading-snug text-ink-2">
                  {ev.text}
                </span>
                {lang === "en" && (
                  <span className="mt-1 block whitespace-pre-line border-l-2 border-line pl-2 text-[12px] italic leading-snug text-ink-3">
                    {ev.gloss_en}
                  </span>
                )}
              </span>
            </label>
          );
        })}
      </fieldset>

      {selected.size === 0 && <p className="text-sm text-alarm">{t("intake.pickOne")}</p>}
      <ErrorNote code={error} />
      <button
        type="button"
        disabled={busy || selected.size === 0}
        onClick={read}
        className={`w-full px-4 py-3 text-sm ${c.intake_done ? "btn-quiet" : "btn-primary"}`}
      >
        {busy ? t("intake.reading") : c.intake_done ? t("intake.reread") : t("intake.read")}
      </button>

      {c.intake_done && (
        <section className="fade-in space-y-4">
          <div className="card p-4">
            <SectionTitle aside={<SimBadge />}>{t("intake.found")}</SectionTitle>
            <dl>
              {facts.map((fact) => (
                <FactRow key={fact.key} fact={fact} />
              ))}
            </dl>
          </div>
          {c.exposures.length > 0 && (
            <div className="rounded-xl border border-alarm/30 bg-alarm-soft p-4">
              <p className="text-sm font-semibold text-alarm">{t("intake.exposures", { n: c.exposures.length })}</p>
              <ul className="mt-2 space-y-1">
                {c.exposures.map((ex) => (
                  <li key={ex.code} className="text-[13px] text-ink">
                    {tc("exposure", ex.code)}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <button
            type="button"
            onClick={() => navigate("/app/contain")}
            className="btn-primary flex w-full items-center justify-center gap-2 px-4 py-3 text-sm"
          >
            {t("intake.next")}
            <ArrowRight size={16} aria-hidden />
          </button>
        </section>
      )}
    </div>
  );
}

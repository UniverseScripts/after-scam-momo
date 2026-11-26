import { ArrowRight, CircleCheck, CircleX, Hourglass, Lock, Send, ShieldOff } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { api } from "../api/client";
import type { ErrorCode, PackName, PackView } from "../api/types";
import { ErrorNote, SectionTitle, SimBadge } from "../components/ui";
import { useI18n } from "../i18n";
import { errorCode, useCase } from "../state/case";
import { NeedIntake } from "./Contain";
import { FactRow } from "./Intake";

const PARTIES: PackName[] = ["police", "bank", "family"];

/** Signature element: a field this party may not see, shown as a labelled seal instead of a black bar. */
export function SealedField({ label, party }: { label: string; party: string }) {
  const { t } = useI18n();
  return (
    <div className="seal-band my-1.5 flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5">
      <span className="text-[12.5px] text-ink-2">{label}</span>
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-stamp">
        <Lock size={11} aria-hidden />
        {t("pack.sealed", { party })}
      </span>
    </div>
  );
}

export function DraftCheckNote({ pack }: { pack: Pick<PackView, "check"> }) {
  const { t, tc } = useI18n();
  if (pack.check.ok) {
    return (
      <p className="mt-2 flex items-center gap-1.5 text-[12px] font-medium text-safe">
        <CircleCheck size={14} aria-hidden />
        {t("pack.ready")}
      </p>
    );
  }
  return (
    <div className="mt-2 text-[12px] text-alarm">
      <p className="flex items-center gap-1.5 font-semibold">
        <CircleX size={14} aria-hidden />
        {t("pack.notReady")}
      </p>
      <ul className="mt-1 list-disc pl-5">
        {pack.check.problems.map((p) => (
          <li key={`${p.code}-${p.key}`}>{tc("problem", p.code, { key: tc("fact", p.key) })}</li>
        ))}
      </ul>
    </div>
  );
}

function PackPanel({ pack }: { pack: PackView }) {
  const { t, tc, lang, date } = useI18n();
  const { access, setAccess } = useCase();
  const [error, setError] = useState<ErrorCode | null>(null);
  const partyName = tc("pack", pack.party);
  const grant = access?.grants.filter((g) => g.party === pack.party).at(-1);
  const shared = Boolean(grant?.active);

  const share = async () => {
    setError(null);
    try {
      setAccess(await api.share(pack.party));
    } catch (err) {
      setError(errorCode(err));
    }
  };

  return (
    <div className="fade-in space-y-3">
      <div>
        <p className="eyebrow mb-1">{t("pack.sees", { party: partyName })}</p>
        <dl>
          {pack.fields.map((fact) => (
            <FactRow key={fact.key} fact={fact} />
          ))}
        </dl>
        <div className="mt-2">
          {pack.withheld.map((key) => (
            <SealedField key={key} label={tc("fact", key)} party={partyName} />
          ))}
        </div>
      </div>
      <div className="rounded-xl bg-paper p-3">
        <div className="mb-1 flex items-center justify-between">
          <p className="eyebrow">{t("pack.draft")}</p>
          <SimBadge />
        </div>
        <p className="whitespace-pre-line text-[13px] leading-relaxed">{pack.draft[lang]}</p>
        <DraftCheckNote pack={pack} />
      </div>
      <ErrorNote code={error} />
      {shared ? (
        <div className="rounded-xl border border-safe/30 bg-safe-soft p-3 text-[12.5px] text-safe">
          <p className="font-semibold">{t("pack.shared", { party: partyName })}</p>
          <p className="mt-0.5">
            {grant?.expires_at ? t("pack.until", { date: date(grant.expires_at) }) : t("pack.noExpiry")} ·{" "}
            {t("pack.manage")}
          </p>
        </div>
      ) : (
        <button
          type="button"
          disabled={!pack.check.ok}
          onClick={share}
          className="btn-primary flex w-full items-center justify-center gap-2 px-4 py-2.5 text-sm"
        >
          <Send size={15} aria-hidden />
          {t("pack.share", { party: partyName })}
          <SimBadge kind="action" />
        </button>
      )}
    </div>
  );
}

export function Report() {
  const { t, tc, time, dateTime, money } = useI18n();
  const { caseView } = useCase();
  const navigate = useNavigate();
  const [active, setActive] = useState<PackName | null>(null);
  const [pack, setPack] = useState<PackView | null>(null);
  const [error, setError] = useState<ErrorCode | null>(null);
  const c = caseView!;

  if (!c.intake_done) return <NeedIntake message={t("report.needIntake")} />;

  // Packs load on click, not in an effect, so React's dev double-render can't double-log anything.
  const open = async (party: PackName) => {
    setActive(party);
    setError(null);
    try {
      setPack(await api.pack(party));
    } catch (err) {
      setPack(null);
      setError(errorCode(err));
    }
  };

  const included = c.evidence.filter((e) => e.included).sort((a, b) => a.at.localeCompare(b.at));
  const amountFor = (id: string) => {
    const key = id === "E5" ? "transfer_1_amount" : id === "E6" ? "transfer_2_amount" : null;
    const fact = key ? c.facts.find((f) => f.key === key) : undefined;
    return fact ? money(Number(fact.value)) : null;
  };
  const hoursLeft = c.bank_deadline
    ? Math.floor((new Date(c.bank_deadline).getTime() - Date.now()) / 3_600_000)
    : null;
  const okCount = c.completeness.filter((x) => x.ok).length;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-semibold">{t("report.title")}</h2>
        <p className="mt-1 text-sm text-ink-2">{t("report.lede")}</p>
      </div>

      {c.bank_deadline && hoursLeft !== null && (
        <div className="flex items-center gap-3 rounded-xl bg-ink p-3 text-white">
          <Hourglass size={20} className="shrink-0 text-stamp-soft" aria-hidden />
          <div className="min-w-0">
            <p className="text-[12px] text-white/70">{t("report.deadline")}</p>
            <p className="font-mono text-lg font-semibold">
              {hoursLeft >= 0 ? t("report.deadline.left", { h: hoursLeft }) : t("report.deadline.past")}
            </p>
            <p className="text-[11.5px] text-white/70">
              {t("report.deadline.body", { date: dateTime(c.bank_deadline) })}
            </p>
          </div>
        </div>
      )}

      <section className="card p-4">
        <SectionTitle>{t("report.timeline")}</SectionTitle>
        <ol className="relative ml-1.5 border-l border-line">
          {included.map((ev) => {
            const amount = amountFor(ev.id);
            return (
              <li key={ev.id} className="relative pb-3 pl-4 last:pb-0">
                <span
                  aria-hidden
                  className={`absolute -left-[5px] top-1.5 size-2.5 rounded-full ${amount ? "bg-alarm" : "bg-stamp"}`}
                />
                <p className="font-mono text-[11px] text-ink-3">
                  {time(ev.at)} · {ev.id}
                </p>
                <p className="text-[13px] font-medium">
                  {tc("evidence", ev.kind)}
                  {amount && <span className="ml-1.5 font-semibold text-alarm">−{amount}</span>}
                </p>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="card p-4">
        <SectionTitle
          aside={
            <span className="font-mono text-[11px] text-ink-3">
              {t("report.completeness.count", { ok: okCount, total: c.completeness.length })}
            </span>
          }
        >
          {t("report.completeness")}
        </SectionTitle>
        <ul className="grid grid-cols-2 gap-1.5">
          {c.completeness.map((item) => (
            <li
              key={item.category}
              className={`flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[12px] ${
                item.ok ? "bg-safe-soft text-safe" : "bg-alarm-soft text-alarm"
              }`}
            >
              {item.ok ? <CircleCheck size={13} aria-hidden /> : <CircleX size={13} aria-hidden />}
              <span className="min-w-0">{tc("category", item.category)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[11px] text-ink-3">{t("report.completeness.source")}</p>
      </section>

      <section className="card p-4">
        <SectionTitle>{t("report.packs")}</SectionTitle>
        <div role="tablist" className="mb-3 grid grid-cols-3 gap-1 rounded-xl bg-paper p-1">
          {PARTIES.map((party) => (
            <button
              key={party}
              type="button"
              role="tab"
              aria-selected={active === party}
              onClick={() => open(party)}
              className={`rounded-lg px-2 py-1.5 text-[13px] font-semibold transition-colors ${
                active === party ? "bg-card text-ink shadow-sm" : "text-ink-2 hover:text-ink"
              }`}
            >
              {tc("pack", party)}
            </button>
          ))}
        </div>
        <ErrorNote code={error} />
        {pack && active === pack.party && <PackPanel pack={pack} />}
      </section>

      <section className="rounded-xl border border-line bg-card p-4">
        <div className="flex items-start gap-3">
          <ShieldOff size={18} className="mt-0.5 shrink-0 text-ink-3" aria-hidden />
          <div>
            <p className="text-[13.5px] font-semibold">{t("insurer.title")}</p>
            <p className="text-[13px] font-medium text-alarm">{t("insurer.no")}</p>
            <p className="mt-1 text-[12.5px] text-ink-2">{t("insurer.body")}</p>
            <p className="mt-1 text-[11px] text-ink-3">{t("insurer.source")}</p>
          </div>
        </div>
      </section>

      <button
        type="button"
        onClick={() => navigate("/app/protect")}
        className="btn-primary flex w-full items-center justify-center gap-2 px-4 py-3 text-sm"
      >
        {t("report.next")}
        <ArrowRight size={16} aria-hidden />
      </button>
    </div>
  );
}

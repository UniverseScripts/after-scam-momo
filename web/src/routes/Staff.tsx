import { ArrowLeft, FolderLock, Send, ShieldCheck, Timer, UserRoundCheck } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { api } from "../api/client";
import type { AccessRequest, Actor, ErrorCode, FreezeDraft, PackView } from "../api/types";
import { ErrorNote, LangToggle, ResetButton, SectionTitle, SimBadge } from "../components/ui";
import { useI18n } from "../i18n";
import { errorCode, useCase } from "../state/case";
import { FactRow } from "./Intake";
import { DraftCheckNote } from "./Report";
import { LogLine } from "./WhoLooked";

const SUMMARY_KEYS = ["scam_type", "total_amount", "receiving_account", "transfer_1_time", "transfer_2_time"];

export function Staff() {
  const { t, tc, lang, time, dateTime } = useI18n();
  const { caseView, access, refresh } = useCase();
  const [actors, setActors] = useState<Actor[]>([]);
  const [actor, setActor] = useState("fraud.an");
  const [requests, setRequests] = useState<AccessRequest[]>([]);
  const [freeze, setFreeze] = useState<FreezeDraft | null>(null);
  const [full, setFull] = useState<{ by: string; pack: PackView } | null>(null);
  const [reason, setReason] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [errors, setErrors] = useState<Record<string, ErrorCode | null>>({});

  const load = useCallback(async () => {
    try {
      const [a, r, f] = await Promise.all([api.actors(), api.requests(), api.freezeDraft()]);
      setActors(a.filter((x) => x.role.startsWith("momo_") || x.role === "intern"));
      setRequests(r);
      setFreeze(f);
    } catch (err) {
      setErrors((e) => ({ ...e, load: errorCode(err) }));
    }
    await refresh();
  }, [refresh]);

  useEffect(() => {
    void load();
  }, [load]);

  const attempt = async (slot: string, fn: () => Promise<void>) => {
    setErrors((e) => ({ ...e, [slot]: null }));
    try {
      await fn();
    } catch (err) {
      setErrors((e) => ({ ...e, [slot]: errorCode(err) }));
    }
    await load();
  };

  const openFull = () =>
    attempt("full", async () => {
      setFull(null);
      const pack = await api.pack("full", actor);
      setFull({ by: actor, pack });
    });
  const request = () => attempt("request", async () => void (await api.createRequest(reason, actor)));
  const approve = (id: string) => attempt(`approve-${id}`, async () => void (await api.approve(id, actor)));
  const send = () =>
    attempt("freeze", async () => {
      await api.sendFreeze(actor);
      setConfirming(false);
    });

  const summary = SUMMARY_KEYS.map((k) => caseView?.facts.find((f) => f.key === k)).filter(Boolean);
  const done = caseView?.checklist.filter((s) => s.done).length ?? 0;

  return (
    <div className="min-h-dvh">
      <header className="border-b border-line bg-card">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-4 px-5 py-3">
          <Link to="/" className="inline-flex items-center gap-1 text-sm text-ink-2 hover:text-ink">
            <ArrowLeft size={15} aria-hidden />
            {t("app.home")}
          </Link>
          <div className="min-w-0">
            <h1 className="text-lg font-semibold">{t("staff.title")}</h1>
            <p className="text-xs text-ink-3">
              {t("staff.sub")} · {t("app.tag")}
            </p>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm">
              <span className="text-ink-2">{t("staff.actingAs")}</span>
              <select
                value={actor}
                onChange={(e) => {
                  setActor(e.target.value);
                  setErrors({});
                  setConfirming(false);
                }}
                className="rounded-lg border border-line bg-card px-2 py-1.5 text-sm font-medium"
              >
                {actors.map((a) => (
                  <option key={a.id} value={a.id}>
                    {tc("actor", a.id)}
                  </option>
                ))}
              </select>
            </label>
            <span className="sim-tag rounded-full px-2 py-0.5 text-[11px] font-semibold">{t("staff.actingAs.note")}</span>
            <Link to="/app/intake" className="btn-quiet px-3 py-1.5 text-xs">
              {t("app.victim")}
            </Link>
            <ResetButton />
            <LangToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl gap-5 px-5 py-6 lg:grid-cols-[1fr_1.2fr_1.1fr]">
        {/* Case summary: what every staff member may see. */}
        <section className="card h-fit p-5">
          <p className="font-mono text-xs text-ink-3">{caseView?.case_id}</p>
          <h2 className="text-xl font-semibold">{t("staff.summary")}</h2>
          {caseView && (
            <p className="text-xs text-ink-3">{t("staff.opened", { time: dateTime(caseView.started_at) })}</p>
          )}
          {caseView && !caseView.intake_done ? (
            <p className="mt-4 rounded-lg bg-paper p-3 text-sm text-ink-2">{t("staff.needIntake")}</p>
          ) : (
            caseView && (
              <>
                <dl className="mt-3">
                  {summary.map((fact) => fact && <FactRow key={fact.key} fact={fact} />)}
                </dl>
                <p className="eyebrow mt-4">{t("staff.exposures")}</p>
                <ul className="mt-1.5 flex flex-wrap gap-1.5">
                  {caseView.exposures.map((ex) => (
                    <li
                      key={ex.code}
                      className={`rounded-full px-2 py-0.5 text-[11.5px] font-medium ${
                        ex.severity === "critical" ? "bg-alarm-soft text-alarm" : "bg-caution-soft text-caution"
                      }`}
                    >
                      {tc("exposure", ex.code)}
                    </li>
                  ))}
                </ul>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <div className="rounded-lg bg-paper p-3">
                    <p className="flex items-center gap-1 text-[11.5px] text-ink-3">
                      <ShieldCheck size={12} aria-hidden />
                      {t("staff.contain")}
                    </p>
                    <p className="font-mono text-lg font-semibold">
                      {done}/{caseView.checklist.length}
                    </p>
                  </div>
                  {caseView.bank_deadline && (
                    <div className="rounded-lg bg-paper p-3">
                      <p className="flex items-center gap-1 text-[11.5px] text-ink-3">
                        <Timer size={12} aria-hidden />
                        {t("staff.deadline")}
                      </p>
                      <p className="font-mono text-sm font-semibold">{dateTime(caseView.bank_deadline)}</p>
                    </div>
                  )}
                </div>
              </>
            )
          )}
          <p className="mt-4 text-[11.5px] text-ink-3">{t("staff.noOutreach")}</p>
        </section>

        {/* Full file behind a two-person approval. */}
        <section className="space-y-4">
          <div className="card p-5">
            <SectionTitle>
              <span className="inline-flex items-center gap-2">
                <FolderLock size={17} className="text-stamp" aria-hidden />
                {t("staff.full.title")}
              </span>
            </SectionTitle>
            <p className="text-[13px] text-ink-2">{t("staff.full.body")}</p>
            <button type="button" onClick={openFull} className="btn-primary mt-3 px-4 py-2 text-sm">
              {t("staff.full.open")}
            </button>
            <div className="mt-2">
              <ErrorNote code={errors.full ?? null} />
            </div>
            {full && (
              <div className="fade-in mt-3 rounded-xl bg-paper p-3">
                <p className="text-[12px] font-semibold text-safe">
                  {t("staff.full.opened", { actor: tc("actor", full.by) })}
                </p>
                <dl className="mt-1">
                  {full.pack.fields.map((fact) => (
                    <FactRow key={fact.key} fact={fact} />
                  ))}
                </dl>
              </div>
            )}
          </div>

          <div className="card p-5">
            <SectionTitle>{t("staff.request")}</SectionTitle>
            <label className="block text-[12.5px] text-ink-2" htmlFor="reason">
              {t("staff.request.reason")}
            </label>
            <input
              id="reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={280}
              placeholder={t("staff.request.placeholder")}
              className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-stamp"
            />
            <button type="button" onClick={request} className="btn-quiet mt-2 px-3 py-1.5 text-sm">
              {t("staff.request")}
            </button>
            <div className="mt-2">
              <ErrorNote code={errors.request ?? null} />
            </div>

            <p className="eyebrow mt-5">{t("staff.requests")}</p>
            {requests.length === 0 && <p className="mt-1 text-[12.5px] text-ink-3">{t("staff.requests.none")}</p>}
            <ul className="mt-2 space-y-2">
              {requests.map((r) => (
                <li key={r.id} className="rounded-xl border border-line p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-mono text-xs text-ink-3">
                      {r.id} · {t("staff.requestedBy", { actor: tc("actor", r.requester) })}
                    </p>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        r.status === "approved" ? "bg-safe-soft text-safe" : "bg-stamp-soft text-stamp"
                      }`}
                    >
                      {tc("staff.status", r.status)}
                    </span>
                  </div>
                  {r.reason && <p className="mt-1 text-[13px]">{r.reason}</p>}
                  {/* Quorum: two approvers other than the requester. */}
                  <div className="mt-2 flex items-center gap-2">
                    {Array.from({ length: r.needed }).map((_, i) => (
                      <span
                        key={i}
                        className={`flex size-7 items-center justify-center rounded-full border-2 text-[10px] font-semibold ${
                          r.approvals[i] ? "border-safe bg-safe-soft text-safe" : "border-dashed border-line text-ink-3"
                        }`}
                        title={r.approvals[i] ? tc("actor", r.approvals[i]) : undefined}
                      >
                        {r.approvals[i] ? <UserRoundCheck size={14} aria-hidden /> : i + 1}
                      </span>
                    ))}
                    <span className="text-[12px] text-ink-2">
                      {t("staff.approvals", { n: r.approvals.length, needed: r.needed })}
                    </span>
                  </div>
                  {r.status === "pending" && (
                    <button
                      type="button"
                      onClick={() => approve(r.id)}
                      className="btn-quiet mt-2 px-3 py-1.5 text-xs"
                    >
                      {t("staff.approve", { actor: tc("actor", actor) })}
                    </button>
                  )}
                  <div className="mt-2">
                    <ErrorNote code={errors[`approve-${r.id}`] ?? null} />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Hold request: drafted, checked, and sent only by a person. Then the log. */}
        <section className="space-y-4">
          <div className="card p-5">
            <SectionTitle aside={<SimBadge />}>{t("staff.freeze.title")}</SectionTitle>
            <p className="text-[12.5px] text-ink-2">{t("staff.freeze.body")}</p>
            {freeze && (
              <>
                <p className="mt-3 whitespace-pre-line rounded-xl bg-paper p-3 text-[13px] leading-relaxed">
                  {freeze.draft[lang]}
                </p>
                <DraftCheckNote pack={freeze} />
                {!confirming ? (
                  <button
                    type="button"
                    disabled={!freeze.check.ok}
                    onClick={() => setConfirming(true)}
                    className="btn-primary mt-3 inline-flex items-center gap-2 px-4 py-2 text-sm"
                  >
                    <Send size={15} aria-hidden />
                    {t("staff.freeze.send")}
                  </button>
                ) : (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button type="button" onClick={send} className="btn-primary px-4 py-2 text-sm">
                      {t("staff.freeze.confirm")}
                    </button>
                    <button type="button" onClick={() => setConfirming(false)} className="btn-quiet px-3 py-2 text-sm">
                      {t("staff.freeze.cancel")}
                    </button>
                    <SimBadge kind="action" />
                  </div>
                )}
                <div className="mt-2">
                  <ErrorNote code={errors.freeze ?? null} />
                </div>
                {freeze.sent.map((entry) => (
                  <p key={entry.at} className="mt-2 text-[12px] text-safe">
                    {t("staff.freeze.sent", { time: time(entry.at), actor: tc("actor", entry.actor) })}
                  </p>
                ))}
              </>
            )}
          </div>

          <div className="card p-5">
            <SectionTitle>{t("staff.log")}</SectionTitle>
            <ul className="max-h-[420px] overflow-y-auto">
              {access?.log.map((entry, i) => (
                <LogLine key={`${entry.at}-${i}`} entry={entry} />
              ))}
            </ul>
          </div>
          <ErrorNote code={errors.load ?? null} />
        </section>
      </main>
    </div>
  );
}

import { ArrowRight, BellRing, CircleCheck, CircleHelp, OctagonAlert, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { api } from "../api/client";
import type { ErrorCode, MessageCheck, Verdict } from "../api/types";
import { ErrorNote, SectionTitle, SimBadge } from "../components/ui";
import { useI18n } from "../i18n";
import { errorCode, useCase } from "../state/case";

const TONE: Record<Verdict, { box: string; text: string; Icon: typeof OctagonAlert }> = {
  not_on_case: { box: "border-alarm/40 bg-alarm-soft", text: "text-alarm", Icon: OctagonAlert },
  on_case_outside_app: { box: "border-caution/40 bg-caution-soft", text: "text-caution", Icon: TriangleAlert },
  matches_grant: { box: "border-safe/40 bg-safe-soft", text: "text-safe", Icon: CircleCheck },
  unclear: { box: "border-line bg-paper", text: "text-ink-2", Icon: CircleHelp },
};

function VerdictCard({ result }: { result: MessageCheck }) {
  const { t, tc } = useI18n();
  const tone = TONE[result.verdict];
  return (
    <div className={`fade-in mt-2 rounded-xl border p-3 ${tone.box}`} aria-live="polite">
      <div className="flex items-start justify-between gap-2">
        <p className={`flex items-start gap-1.5 text-[13.5px] font-semibold ${tone.text}`}>
          <tone.Icon size={16} className="mt-0.5 shrink-0" aria-hidden />
          {tc("verdict", result.verdict)}
        </p>
        <SimBadge />
      </div>
      <p className="mt-1 text-[12.5px] leading-snug text-ink">{tc("verdict", `${result.verdict}.body`)}</p>
      {result.claimed_party !== "unknown" && (
        <p className="mt-2 text-[12px] text-ink-2">
          {t("protect.claimed")}: <span className="font-semibold text-ink">{tc("claimed", result.claimed_party)}</span>
        </p>
      )}
      {result.reasons.length > 0 && (
        <div className="mt-2">
          <p className="eyebrow">{t("protect.reasons")}</p>
          <ul className="mt-1 flex flex-wrap gap-1">
            {result.reasons.map((reason) => (
              <li key={reason} className="rounded-full bg-card px-2 py-0.5 text-[11.5px] text-ink">
                {tc("reason", reason)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function Protect() {
  const { t, tc, lang } = useI18n();
  const { caseView, access } = useCase();
  const navigate = useNavigate();
  const [results, setResults] = useState<Record<string, MessageCheck>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<ErrorCode | null>(null);
  const c = caseView!;

  const run = async (id: string, input: { text?: string; preset_id?: string }) => {
    setBusy(id);
    setError(null);
    try {
      const result = await api.checkMessage(input);
      setResults((prev) => ({ ...prev, [id]: result }));
    } catch (err) {
      setError(errorCode(err));
    } finally {
      setBusy(null);
    }
  };

  const active = (access?.grants ?? []).filter((g) => g.active && g.party !== "full_pack");
  const presets = [...c.presets].sort((a, b) => a.day - b.day);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-semibold">{t("protect.title")}</h2>
        <p className="mt-1 text-sm text-ink-2">{t("protect.lede")}</p>
      </div>

      <section>
        <p className="eyebrow mb-2">{t("protect.parties")}</p>
        {active.length === 0 ? (
          <p className="text-[12.5px] text-ink-3">{t("protect.parties.none")}</p>
        ) : (
          <ul className="flex flex-wrap gap-1.5">
            {active.map((g) => (
              <li
                key={`${g.party}-${g.granted_at}`}
                className="inline-flex items-center gap-1 rounded-full bg-stamp-soft px-2.5 py-1 text-[12px] font-medium text-stamp"
              >
                <CircleCheck size={12} aria-hidden />
                {tc("grant", g.party)}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <SectionTitle>{t("protect.inbox")}</SectionTitle>
        <ul className="space-y-2">
          {presets.map((msg) => (
            <li key={msg.id} className="card p-3">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-[13px] font-semibold">{msg.sender}</p>
                <p className="shrink-0 font-mono text-[10.5px] text-ink-3">{t("protect.day", { n: msg.day })}</p>
              </div>
              <p className="mt-1 text-[12.5px] leading-snug text-ink-2">{msg.text}</p>
              {lang === "en" && (
                <p className="mt-1 border-l-2 border-line pl-2 text-[12px] italic leading-snug text-ink-3">
                  {msg.gloss_en}
                </p>
              )}
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => run(msg.id, { preset_id: msg.id })}
                className="btn-quiet mt-2 px-3 py-1.5 text-xs"
              >
                {busy === msg.id ? t("protect.checking") : t("protect.check")}
              </button>
              {results[msg.id] && <VerdictCard result={results[msg.id]} />}
            </li>
          ))}
        </ul>
      </section>

      <section className="card p-3">
        <label htmlFor="paste" className="text-[13px] font-semibold">
          {t("protect.paste")}
        </label>
        <textarea
          id="paste"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          maxLength={2000}
          placeholder={t("protect.placeholder")}
          className="mt-2 w-full resize-y rounded-lg border border-line bg-paper p-2 text-[13px] outline-none focus:border-stamp"
        />
        <button
          type="button"
          disabled={busy !== null || !text.trim()}
          onClick={() => run("pasted", { text })}
          className="btn-primary mt-2 px-4 py-2 text-sm"
        >
          {busy === "pasted" ? t("protect.checking") : t("protect.check")}
        </button>
        {results.pasted && <VerdictCard result={results.pasted} />}
      </section>

      <ErrorNote code={error} />

      <section className="flex items-start gap-3 rounded-xl border border-dashed border-line p-3">
        <BellRing size={16} className="mt-0.5 shrink-0 text-ink-3" aria-hidden />
        <div>
          <p className="flex items-center gap-2 text-[13px] font-semibold">
            {t("protect.checkins")}
            <SimBadge kind="planned" />
          </p>
          <p className="mt-0.5 text-[12.5px] text-ink-2">{t("protect.checkins.body")}</p>
        </div>
      </section>

      <p className="text-[11.5px] text-ink-3">{t("protect.source")}</p>
      <button
        type="button"
        onClick={() => navigate("/app/access")}
        className="btn-primary flex w-full items-center justify-center gap-2 px-4 py-3 text-sm"
      >
        {t("protect.next")}
        <ArrowRight size={16} aria-hidden />
      </button>
    </div>
  );
}

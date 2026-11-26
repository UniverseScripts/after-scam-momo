import { CircleCheck, CircleX, Eye, ShieldX } from "lucide-react";
import { useState } from "react";
import { api } from "../api/client";
import type { ErrorCode, Grant, LogEntry, PackName } from "../api/types";
import { ErrorNote, SectionTitle } from "../components/ui";
import { useI18n } from "../i18n";
import { errorCode, useCase } from "../state/case";

const SHAREABLE = new Set(["police", "bank", "family"]);

export function LogLine({ entry, showSim = true }: { entry: LogEntry; showSim?: boolean }) {
  const { t, tc, time } = useI18n();
  const actor = tc("actor", entry.actor);
  const target = tc("target", entry.target);
  const text =
    entry.action === "granted" && entry.actor === "victim"
      ? t("log.granted.byVictim", { target })
      : tc("log", entry.action, { actor, target });
  const refused = entry.action === "refused" || entry.action === "approval_refused";
  return (
    <li className="flex items-start gap-2.5 border-b border-line py-2 last:border-0">
      <span className="mt-0.5 w-11 shrink-0 font-mono text-[11px] text-ink-3">{time(entry.at)}</span>
      <span className={`min-w-0 flex-1 text-[13px] ${refused ? "text-alarm" : "text-ink"}`}>
        {text}
        {showSim && entry.simulated_party && (
          <span className="ml-1.5 rounded bg-caution-soft px-1 text-[10.5px] text-caution">{t("access.simParty")}</span>
        )}
      </span>
    </li>
  );
}

function latestGrants(grants: Grant[]): Grant[] {
  const byKey = new Map<string, Grant>();
  for (const g of grants) byKey.set(`${g.party}:${g.holder}`, g);
  return [...byKey.values()];
}

export function WhoLooked() {
  const { t, tc, date, time } = useI18n();
  const { access, setAccess, refresh } = useCase();
  const [error, setError] = useState<ErrorCode | null>(null);
  const [tryResult, setTryResult] = useState<{ party: string; ok: boolean } | null>(null);
  if (!access) return null;

  const withdraw = async (party: string) => {
    setError(null);
    try {
      setAccess(await api.withdraw(party));
    } catch (err) {
      setError(errorCode(err));
    }
  };

  const tryAs = async (party: PackName) => {
    setError(null);
    try {
      await api.pack(party, party);
      setTryResult({ party, ok: true });
    } catch {
      setTryResult({ party, ok: false });
    }
    await refresh();
  };

  const grants = latestGrants(access.grants);
  const shareable = grants.filter((g) => SHAREABLE.has(g.party));

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-semibold">{t("access.title")}</h2>
        <p className="mt-1 text-sm text-ink-2">{t("access.lede")}</p>
      </div>

      <section className="card p-4">
        <SectionTitle>{t("access.grants")}</SectionTitle>
        <ul className="space-y-2">
          {grants.map((g) => (
            <li key={`${g.party}:${g.holder}`} className="flex items-center gap-3 rounded-lg bg-paper px-3 py-2">
              {g.active ? (
                <CircleCheck size={16} className="shrink-0 text-safe" aria-hidden />
              ) : (
                <ShieldX size={16} className="shrink-0 text-ink-3" aria-hidden />
              )}
              <div className="min-w-0 flex-1">
                <p className={`text-[13px] font-semibold ${g.active ? "" : "text-ink-3 line-through"}`}>
                  {tc("grant", g.party)}
                  {g.party === "full_pack" && <span className="font-normal"> · {tc("actor", g.holder)}</span>}
                </p>
                <p className="text-[11.5px] text-ink-3">
                  {g.withdrawn_at
                    ? t("access.withdrawn", { time: time(g.withdrawn_at) })
                    : g.expires_at
                      ? t("access.expires", { date: date(g.expires_at) })
                      : t("access.noExpiry")}
                </p>
              </div>
              {SHAREABLE.has(g.party) && g.active && (
                <button
                  type="button"
                  onClick={() => withdraw(g.party)}
                  className="rounded-lg border border-alarm/40 px-2.5 py-1 text-xs font-semibold text-alarm hover:bg-alarm-soft"
                >
                  {t("access.withdraw")}
                </button>
              )}
            </li>
          ))}
        </ul>
        {shareable.length === 0 && <p className="mt-2 text-[12.5px] text-ink-3">{t("access.none")}</p>}
        {shareable.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5 border-t border-line pt-3">
            {shareable.map((g) => (
              <button
                key={g.party}
                type="button"
                onClick={() => tryAs(g.party as PackName)}
                className="btn-quiet inline-flex items-center gap-1 px-2.5 py-1 text-[11.5px]"
              >
                <Eye size={12} aria-hidden />
                {t("access.try", { party: tc("pack", g.party) })}
              </button>
            ))}
          </div>
        )}
        {tryResult && (
          <p
            className={`fade-in mt-2 flex items-center gap-1.5 text-[12.5px] ${tryResult.ok ? "text-safe" : "text-alarm"}`}
          >
            {tryResult.ok ? <CircleCheck size={14} aria-hidden /> : <CircleX size={14} aria-hidden />}
            {t(tryResult.ok ? "access.try.ok" : "access.try.denied", { party: tc("pack", tryResult.party) })}
          </p>
        )}
        <ErrorNote code={error} />
      </section>

      <section className="card p-4">
        <SectionTitle>{t("access.log")}</SectionTitle>
        <ul>
          {access.log.map((entry, i) => (
            <LogLine key={`${entry.at}-${i}`} entry={entry} />
          ))}
        </ul>
      </section>
    </div>
  );
}

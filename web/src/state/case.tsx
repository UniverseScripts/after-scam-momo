import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, ApiError } from "../api/client";
import type { AccessView, CaseView, ErrorCode } from "../api/types";

interface CaseState {
  caseView: CaseView | null;
  access: AccessView | null;
  error: ErrorCode | null;
  refresh: () => Promise<void>;
  setCase: (next: CaseView) => void;
  setAccess: (next: AccessView) => void;
  reset: () => Promise<void>;
}

const Ctx = createContext<CaseState | null>(null);

export function errorCode(err: unknown): ErrorCode {
  return err instanceof ApiError ? err.code : "BAD_REQUEST";
}

export function CaseProvider({ children }: { children: ReactNode }) {
  const [caseView, setCase] = useState<CaseView | null>(null);
  const [access, setAccess] = useState<AccessView | null>(null);
  const [error, setError] = useState<ErrorCode | null>(null);

  const refresh = useCallback(async () => {
    try {
      const [c, a] = await Promise.all([api.getCase(), api.access()]);
      setCase(c);
      setAccess(a);
      setError(null);
    } catch (err) {
      setError(errorCode(err));
    }
  }, []);

  const reset = useCallback(async () => {
    try {
      await api.reset();
    } catch (err) {
      setError(errorCode(err));
      return;
    }
    await refresh();
  }, [refresh]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <Ctx.Provider value={{ caseView, access, error, refresh, setCase, setAccess, reset }}>{children}</Ctx.Provider>
  );
}

export function useCase(): CaseState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useCase outside CaseProvider");
  return ctx;
}

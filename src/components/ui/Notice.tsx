"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, X } from "lucide-react";

export type NoticeData = { tipo: "success" | "error"; mensaje: string } | null;

export function useNotice() {
  const [notice, setNotice] = useState<NoticeData>(null);
  const success = useCallback((mensaje: string) => setNotice({ tipo: "success", mensaje }), []);
  const error = useCallback((err: unknown) => setNotice({
    tipo: "error",
    mensaje: err instanceof Error ? err.message : "Ocurrió un error inesperado.",
  }), []);
  const clear = useCallback(() => setNotice(null), []);
  return { notice, success, error, clear };
}

type LegacyNotice = { message: string; error: boolean };
export function Notice({ notice, onDismiss }: {
  notice: NoticeData | LegacyNotice | null;
  onDismiss: () => void;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const active = notice !== null;
  const isError = notice ? ("tipo" in notice ? notice.tipo === "error" : notice.error) : false;
  const message = notice ? ("mensaje" in notice ? notice.mensaje : notice.message) : "";
  useEffect(() => {
    if (!active) return;
    const before = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    button.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onDismiss(); };
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("keydown", key); document.body.style.overflow = overflow; before?.focus(); };
  }, [active, onDismiss]);
  if (!notice) return null;
  return (
    <div className="modal-overlay show sb-confirm-backdrop">
      <div className="modal sm sb-result-modal" role="alertdialog" aria-modal="true" aria-labelledby="sb-result-title" aria-describedby="sb-result-desc">
        <div className={`m-icon ok ${isError ? "sb-error-icon" : ""}`} aria-hidden="true">{isError ? <X /> : <Check />}</div>
        <h2 id="sb-result-title">{isError ? "No se pudo completar la acción" : "¡Acción Realizada con Éxito!"}</h2>
        <p id="sb-result-desc">{message}</p>
        <div className="m-actions"><button ref={button} className="mbtn ok" type="button" onClick={onDismiss}>Entendido</button></div>
      </div>
    </div>
  );
}

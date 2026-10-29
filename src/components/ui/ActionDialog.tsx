
"use client";

import { useEffect, useRef } from "react";
import {
  Check,
  X,
  AlertTriangle,
  CircleHelp,
} from "lucide-react";

export type DialogVariant =
  | "success"
  | "error"
  | "warning"
  | "confirm";

type Props = {
  open: boolean;
  variant: DialogVariant;
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
};

export default function ActionDialog({
  open,
  variant,
  title,
  message,
  confirmLabel = "Entendido",
  cancelLabel = "Cancelar",
  loading = false,
  onConfirm,
  onClose,
}: Props) {
  const modalRef = useRef<HTMLDivElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    const previous = document.activeElement as HTMLElement | null;
    const oldOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";
    confirmRef.current?.focus();

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape" && !loading) {
        onClose();
      }

      if (event.key === "Tab") {
        const buttons = modalRef.current?.querySelectorAll<
          HTMLButtonElement
        >("button:not(:disabled)");

        if (!buttons?.length) return;

        const first = buttons[0];
        const last = buttons[buttons.length - 1];

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey &&
          document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    document.addEventListener("keydown", onKey);

    return () => {
      document.body.style.overflow = oldOverflow;
      document.removeEventListener("keydown", onKey);
      previous?.focus();
    };
  }, [open, loading, onClose]);

  if (!open) return null;

  const requiereConfirmacion =
    variant === "confirm" || variant === "warning";

  const iconos = {
    success: Check,
    error: X,
    warning: AlertTriangle,
    confirm: CircleHelp,
  };

  const Icono = iconos[variant];

  return (
    <div className="sb-dialog-overlay">
      <div
        ref={modalRef}
        className="sb-dialog"
        data-variant={variant}
        role={requiereConfirmacion ? "alertdialog" : "dialog"}
        aria-modal="true"
        aria-labelledby="sb-dialog-title"
        aria-describedby={
          message ? "sb-dialog-message" : undefined
        }
      >
        <div className="sb-dialog-symbol">
          <Icono size={34} strokeWidth={2.5} />
        </div>

        <h2 id="sb-dialog-title">{title}</h2>

        {message && (
          <p id="sb-dialog-message">{message}</p>
        )}

        <div className="sb-dialog-actions">
          {requiereConfirmacion && (
            <button
              type="button"
              className="sb-dialog-cancel"
              disabled={loading}
              onClick={onClose}
            >
              {cancelLabel}
            </button>
          )}

          <button
            ref={confirmRef}
            type="button"
            className="sb-dialog-confirm"
            disabled={loading}
            onClick={onConfirm}
          >
            {loading ? "Procesando..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

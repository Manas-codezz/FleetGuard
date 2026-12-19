"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

export function WorkspaceDialog({ title, closeLabel, onClose, children, closeDisabled = false, closeClassName }: {
  title: string;
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
  closeDisabled?: boolean;
  closeClassName?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    const trigger = document.activeElement;
    dialog?.showModal();
    return () => {
      dialog?.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); if (!closeDisabled) onClose(); }}
      className="workspace-dialog fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl border bg-background-card p-5 text-text-primary shadow-2xl backdrop:bg-black/65 sm:p-6"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 id={titleId} className="text-xl font-semibold">{title}</h2>
        <Button variant="ghost" size="sm" type="button" disabled={closeDisabled} onClick={onClose} aria-label={closeLabel} className={cn("h-11 w-11 shrink-0 p-0", closeClassName)}>
          <X size={18} aria-hidden />
        </Button>
      </div>
      {children}
    </dialog>
  );
}

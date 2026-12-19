"use client";

import type { RefObject } from "react";
import { newRecordDefaults, toEditableRecord } from "@/lib/editable-record";
import { CreateRecordForm } from "@/components/sale-records/CreateRecordForm";
import { EditRecordForm } from "@/components/sale-records/EditRecordForm";
import { useBackdropClose } from "@/hooks/useBackdropClose";
import { useFormDialog } from "@/hooks/useFormDialog";
import { useVisualViewportCssVars } from "@/hooks/useVisualViewportCssVars";
import type { TranslateFn } from "@/lib/i18n/translations";
import type { DailyRecordRow, DailyWorkRecordRow } from "@/types/daily-records";

type Mode = { type: "create" } | { type: "edit"; record: DailyWorkRecordRow };

export interface RecordDialogState {
  dialogRef: RefObject<HTMLDialogElement | null>;
  mode: Mode;
  formKey: number;
  openCreate: () => void;
  openEdit: (row: DailyRecordRow) => void;
  close: () => void;
}

// The create / edit modal's state: which form it shows and how it opens and closes.
export function useRecordDialog(): RecordDialogState {
  const { dialogRef, content: mode, formKey, open, close } = useFormDialog<Mode>({ type: "create" });
  return {
    dialogRef,
    mode,
    formKey,
    openCreate: () => open({ type: "create" }),
    openEdit: (row) => open({ type: "edit", record: toEditableRecord(row) }),
    close,
  };
}

interface RecordDialogProps {
  state: RecordDialogState;
  dailyRecords: DailyRecordRow[];
  currentUserId: string | null;
  currentUserName: string | null;
  isAdmin: boolean;
  activeUsers: { id: string; name: string }[];
  t: TranslateFn;
}

export function RecordDialog({ state, dailyRecords, currentUserId, currentUserName, isAdmin, activeUsers, t }: RecordDialogProps) {
  const { dialogRef, mode, formKey, close } = state;
  const backdropClose = useBackdropClose();
  // Keeps the record modal (and its Save button) above the phone keyboard.
  useVisualViewportCssVars();

  return (
    <dialog
      ref={dialogRef}
      {...backdropClose}
      className="vertical-scroll w-[calc(100%-1.5rem)] max-h-[min(90dvh,calc(var(--vv-height,100dvh)-1.5rem))] max-w-md overflow-y-auto rounded-2xl border border-foreground/10 bg-background p-4 text-foreground max-sm:mt-[calc(var(--vv-top,0px)+0.75rem)] max-sm:mb-auto sm:p-6"
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        <h3 className="text-base font-semibold">
          {mode.type === "create" ? t("records.newRecord") : t("records.editRecord")}
        </h3>
        <button
          type="button"
          onClick={close}
          aria-label={t("records.close")}
          className="-mr-2 flex size-10 items-center justify-center rounded-lg text-xl leading-none text-foreground/60 hover:bg-foreground/10 hover:text-foreground"
        >
          ×
        </button>
      </div>
      {mode.type === "create" ? (
        <CreateRecordForm
          key={formKey}
          onSaved={close}
          onCancel={close}
          isAdmin={isAdmin}
          activeUsers={activeUsers}
          currentUserName={currentUserName}
          currentUserId={currentUserId}
          lastValues={newRecordDefaults(dailyRecords)}
          t={t}
        />
      ) : (
        <EditRecordForm
          key={formKey}
          record={mode.record}
          onSaved={close}
          onCancel={close}
          isAdmin={isAdmin}
          activeUsers={activeUsers}
          t={t}
        />
      )}
    </dialog>
  );
}

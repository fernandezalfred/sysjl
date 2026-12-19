"use client";

import { startTransition, useMemo, useOptimistic, useRef, useState, type ReactNode } from "react";
import { deleteNote, setNoteItemDone, setNotePinned } from "@/actions/notes";
import { NoteCard } from "@/components/notes/NoteCard";
import { NotesEmptyState, NotesToolbar } from "@/components/notes/NotesToolbar";
import { useSlashFocus } from "@/hooks/useSlashFocus";
import { NoteModal, type NoteModalHandle } from "@/components/notes/NoteModal";
import { actionErrorAlert, confirmAlert, successToast } from "@/lib/alerts";
import { BUSINESS_TIME_ZONE } from "@/lib/dates";
import { translate, type Locale, type TranslateFn } from "@/lib/i18n/translations";
import { filterNotes, noteProgress, setItemDone, sortNotes, type NoteItem, type NoteRow } from "@/lib/notes";

type OptimisticChange =
  | { kind: "pin"; id: string; pinned: boolean }
  | { kind: "item"; id: string; itemId: string; done: boolean }
  | { kind: "delete"; id: string };

function applyChange(notes: NoteRow[], change: OptimisticChange): NoteRow[] {
  if (change.kind === "delete") return notes.filter((note) => note.id !== change.id);
  return notes.map((note) => {
    if (note.id !== change.id) return note;
    if (change.kind === "pin") return { ...note, pinned: change.pinned };
    return { ...note, items: setItemDone(note.items, change.itemId, change.done) };
  });
}

function NoteGrid({ title, notes, render }: { title?: string; notes: NoteRow[]; render: (note: NoteRow) => ReactNode }) {
  if (notes.length === 0) return null;
  return (
    <section className="flex flex-col gap-3">
      {title ? <h2 className="text-xs font-semibold tracking-wider text-foreground/50 uppercase">{title}</h2> : null}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{notes.map(render)}</div>
    </section>
  );
}

// The Notas page: search, "Nueva nota", and the user's notes as cards: pinned first,
// then the others, and the completed ones (every task done) last.
export function NotesSection({ notes, locale }: { notes: NoteRow[]; locale: Locale }) {
  const t: TranslateFn = (key, vars) => translate(locale, key, vars);
  const [optimisticNotes, applyOptimistic] = useOptimistic(notes, applyChange);
  const [query, setQuery] = useState("");
  const modal = useRef<NoteModalHandle>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const dateFormat = useMemo(
    () =>
      new Intl.DateTimeFormat(locale === "es" ? "es-BO" : "en-US", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: BUSINESS_TIME_ZONE,
      }),
    [locale],
  );

  useSlashFocus(searchRef);

  const visible = filterNotes(sortNotes(optimisticNotes), query);
  // Notes whose every task is done move to "Completadas" at the end.
  const completed = visible.filter((note) => noteProgress(note.items).complete);
  const open = visible.filter((note) => !noteProgress(note.items).complete);
  const pinned = open.filter((note) => note.pinned);
  const others = open.filter((note) => !note.pinned);

  function togglePin(note: NoteRow) {
    startTransition(async () => {
      applyOptimistic({ kind: "pin", id: note.id, pinned: !note.pinned });
      const result = await setNotePinned(note.id, !note.pinned);
      if (!result.success) actionErrorAlert(t, result.error);
    });
  }

  function toggleItem(note: NoteRow, item: NoteItem) {
    startTransition(async () => {
      applyOptimistic({ kind: "item", id: note.id, itemId: item.id, done: !item.done });
      const result = await setNoteItemDone(note.id, item.id, !item.done);
      if (!result.success) actionErrorAlert(t, result.error);
    });
  }

  async function remove(note: NoteRow) {
    const text = t("notes.confirmDelete", { title: note.title || t("notes.untitled") });
    if (!(await confirmAlert(t, text, { danger: true }))) return;
    modal.current?.close();
    startTransition(async () => {
      applyOptimistic({ kind: "delete", id: note.id });
      const result = await deleteNote(note.id);
      if (result.success) successToast(t("toast.noteDeleted"));
      else actionErrorAlert(t, result.error);
    });
  }

  const renderCard = (note: NoteRow) => (
    <NoteCard
      key={note.id}
      note={note}
      editedLabel={t("notes.edited", { date: dateFormat.format(new Date(note.updatedAt)) })}
      onOpen={(n) => modal.current?.show(n)}
      onTogglePin={togglePin}
      onToggleItem={toggleItem}
      onDelete={remove}
      t={t}
    />
  );

  return (
    <div className="flex flex-col gap-6">
      <NotesToolbar query={query} onQueryChange={setQuery} onNew={() => modal.current?.show()} searchRef={searchRef} t={t} />

      {optimisticNotes.length === 0 ? (
        <NotesEmptyState onNew={() => modal.current?.show()} t={t} />
      ) : visible.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-foreground/20 px-6 py-12 text-center text-sm text-foreground/60">
          {t("notes.noResults", { query: query.trim() })}
        </p>
      ) : (
        <>
          <p className="-mt-3 text-xs text-foreground/50" aria-live="polite">
            {visible.length === 1 ? t("notes.countOne") : t("notes.count", { count: visible.length })}
          </p>
          <NoteGrid title={t("notes.pinned")} notes={pinned} render={renderCard} />
          <NoteGrid title={pinned.length > 0 ? t("notes.others") : undefined} notes={others} render={renderCard} />
          <NoteGrid title={t("notes.completed")} notes={completed} render={renderCard} />
        </>
      )}

      <NoteModal ref={modal} onDelete={remove} t={t} />
    </div>
  );
}

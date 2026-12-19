import { useCallback, useRef, useState } from "react";

// A <dialog> that shows a form for `content` (create / edit…). Every open bumps
// `formKey`, so the form inside always gets a fresh `key`: without it, reopening in the
// same mode twice in a row (e.g. "New record" after a successful create) reuses the same
// form instance, whose useActionState result stays { success: true } from the prior
// save, and its "call onSaved on success" effect closes the dialog just reopened.
export function useFormDialog<T>(initial: T) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [content, setContent] = useState<T>(initial);
  const [formKey, setFormKey] = useState(0);

  const open = useCallback((next: T) => {
    setContent(next);
    setFormKey((key) => key + 1);
    if (!dialogRef.current?.open) dialogRef.current?.showModal();
  }, []);
  const close = useCallback(() => dialogRef.current?.close(), []);

  return { dialogRef, content, setContent, formKey, open, close };
}

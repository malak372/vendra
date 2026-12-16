import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "./AdminUI";

export default function AdminActionDialog({ title, prompt, submitLabel, submit, onDismiss, onSuccess, children, destructive = false, icon }) {
  const dialog = useRef(null);
  const inFlight = useRef(false);
  const titleId = useId();
  const promptId = useId();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const element = dialog.current;
    if (!element.open) {
      element.showModal();
      if (!element.querySelector("fieldset")) element.querySelector("[data-cancel]")?.focus();
    }
  }, []);

  function dismiss() {
    if (inFlight.current) return;
    dialog.current.close();
    onDismiss();
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (inFlight.current) return;
    const fields = new FormData(event.currentTarget);
    inFlight.current = true;
    setPending(true);
    setError("");
    try {
      const message = await submit(fields);
      dialog.current?.close();
      onSuccess(message);
    } catch (failure) {
      setError(failure.message);
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      className="va-admin-dialog"
      data-tone={destructive ? "red" : "emerald"}
      aria-labelledby={titleId}
      aria-describedby={prompt ? promptId : undefined}
      onCancel={(event) => { event.preventDefault(); dismiss(); }}
    >
      <form onSubmit={handleSubmit} aria-busy={pending}>
        <header className="va-admin-dialog-header">
          <span className="va-admin-symbol" data-tone={destructive ? "red" : "emerald"}><Icon name={icon || (destructive ? "exclamation-triangle" : "shield-check")} /></span>
          <h2 id={titleId}>{title}</h2>
          {prompt && <p id={promptId}>{prompt}</p>}
        </header>
        {children && <fieldset disabled={pending}>{children}</fieldset>}
        {error && <p className="va-admin-action-error" role="alert"><Icon name="exclamation-circle" /> {error}</p>}
        <div className="va-admin-filter-actions">
          <button className="va-admin-button va-admin-button-outline" type="button" data-cancel onClick={dismiss} disabled={pending}>
            Cancel
          </button>
          <button className={`va-admin-button${destructive ? " va-admin-button-danger" : ""}`} type="submit" disabled={pending}>
            {pending ? "Saving…" : submitLabel}
          </button>
        </div>
      </form>
    </dialog>
  );
}

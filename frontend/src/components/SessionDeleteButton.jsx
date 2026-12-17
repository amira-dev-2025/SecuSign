import { useState } from "react";

export default function SessionDeleteButton({
  session,
  onDelete,
  onError,
  className = "da-btn da-btn--danger",
}) {
  const [deleting, setDeleting] = useState(false);

  if (!session) return null;

  const isFinished =
    session.phase === "finished" || session.status === "closed";

  if (isFinished) return null;

  async function handleClick(e) {
    e.stopPropagation();

    const confirmed = window.confirm(
      `Supprimer la session "${session.title}" ? Cette action est irréversible.`
    );
    if (!confirmed) return;

    setDeleting(true);
    try {
      await onDelete(session.id);
    } catch (err) {
      onError?.(err?.message || "Impossible de supprimer la session.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <button
      type="button"
      className={className}
      onClick={handleClick}
      disabled={deleting}
    >
      {deleting ? "Suppression..." : "Supprimer"}
    </button>
  );
}
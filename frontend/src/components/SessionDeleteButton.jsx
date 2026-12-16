import { useState } from "react";
import Button from "./Button";

export default function SessionDeleteButton({ session, onDelete, onError }) {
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
    <Button type="button" onClick={handleClick} disabled={deleting}>
      {deleting ? "Suppression..." : "Supprimer"}
    </Button>
  );
}
import { useState } from "react";
import Button from "./Button";
import SessionDeleteButton from "./SessionDeleteButton";
import SessionEditForm from "./SessionEditForm";

function formatDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("fr-FR");
}

function formatTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

export default function TrainerSessionsList({
  sessions,
  onUpdateSession,
  onDeleteSession,
  onOpenSession,
}) {
  const [editingSession, setEditingSession] = useState(null);
  const [actionError, setActionError] = useState("");

  async function handleSaveEdit(sessionId, payload) {
    setActionError("");
    const updated = await onUpdateSession(sessionId, payload);
    setEditingSession(null);
    return updated;
  }

  async function handleDelete(sessionId) {
    setActionError("");
    await onDeleteSession(sessionId);
    if (editingSession?.id === sessionId) {
      setEditingSession(null);
    }
  }

  return (
    <section className="carte">
      <h2 style={{ fontSize: "1.125rem", marginBottom: 12 }}>
        Sessions ({sessions.length})
      </h2>

      {actionError && (
        <p role="alert" style={{ color: "#dc2626", marginBottom: 12 }}>
          {actionError}
        </p>
      )}

      {sessions.length === 0 ? (
        <p style={{ color: "#6b7280" }}>Aucune session pour le moment.</p>
      ) : (
        <ul
          style={{
            listStyle: "none",
            padding: 0,
            margin: 0,
            display: "grid",
            gap: 10,
          }}
        >
          {sessions.map((session) => {
            const isFinished =
              session.phase === "finished" || session.status === "closed";
            const present = session.stats?.present ?? 0;
            const total = session.stats?.total ?? 0;

            return (
              <li
                key={session.id}
                style={{
                  padding: 12,
                  border: "1px solid #e5e7eb",
                  borderRadius: 6,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  flexWrap: "wrap",
                  background: "#fff",
                }}
              >
                <div>
                  <strong>{session.title}</strong>
                  <div style={{ fontSize: "0.875rem", color: "#4b5563" }}>
                    {session.promotion?.name} · {formatDate(session.startsAt)} (
                    {formatTime(session.startsAt)} – {formatTime(session.endsAt)}) ·{" "}
                    {present}/{total} présents
                  </div>
                </div>

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {onOpenSession && (
                    <Button
                      type="button"
                      onClick={() => onOpenSession(session)}
                    >
                      {isFinished ? "Voir" : "Ouvrir"}
                    </Button>
                  )}

                  {!isFinished && (
                    <>
                      <Button
                        type="button"
                        onClick={() => setEditingSession(session)}
                      >
                        Modifier
                      </Button>

                      <SessionDeleteButton
                        session={session}
                        onDelete={handleDelete}
                        onError={setActionError}
                      />
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <SessionEditForm
        session={editingSession}
        onSave={handleSaveEdit}
        onCancel={() => setEditingSession(null)}
      />
    </section>
  );
}
import { useEffect, useState } from "react";
import Button from "./Button";

function toDateInputValue(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function toTimeInputValue(iso, fallback = "09:00") {
  if (!iso) return fallback;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return fallback;
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function SessionEditForm({ session, onSave, onCancel }) {
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("12:00");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    if (!session) return;
    setTitle(session.title || "");
    setDate(toDateInputValue(session.startsAt));
    setStartTime(toTimeInputValue(session.startsAt, "09:00"));
    setEndTime(toTimeInputValue(session.endsAt, "12:00"));
    setFormError("");
  }, [session]);

  if (!session) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError("");

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setFormError("Le titre de la session est obligatoire.");
      return;
    }

    const startsAt = new Date(`${date}T${startTime}:00`);
    const endsAt = new Date(`${date}T${endTime}:00`);

    if (
      Number.isNaN(startsAt.getTime()) ||
      Number.isNaN(endsAt.getTime()) ||
      endsAt <= startsAt
    ) {
      setFormError("L'heure de fin doit être supérieure à l'heure de début.");
      return;
    }

    setSubmitting(true);
    try {
      await onSave(session.id, {
        title: trimmedTitle,
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
      });
    } catch (err) {
      setFormError(err?.message || "Impossible de modifier la session.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="carte" onSubmit={handleSubmit} style={{ marginTop: 16 }}>
      <h3 style={{ fontSize: "1.05rem", marginBottom: 12 }}>
        Modifier la session — {session.promotion?.name ?? ""}
      </h3>

      {formError && (
        <p role="alert" style={{ color: "#dc2626", marginBottom: 10 }}>
          {formError}
        </p>
      )}

      <div style={{ display: "grid", gap: 10 }}>
        <label style={{ display: "grid", gap: 4 }}>
          <span>Titre</span>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </label>

        <label style={{ display: "grid", gap: 4 }}>
          <span>Date</span>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />
        </label>

        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <label style={{ display: "grid", gap: 4 }}>
            <span>Début</span>
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              required
            />
          </label>

          <label style={{ display: "grid", gap: 4 }}>
            <span>Fin</span>
            <input
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              required
            />
          </label>
        </div>
      </div>

      <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
        <Button type="submit" disabled={submitting}>
          {submitting ? "Enregistrement..." : "Enregistrer"}
        </Button>
        <Button type="button" onClick={onCancel} disabled={submitting}>
          Annuler
        </Button>
      </div>
    </form>
  );
}
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import DaLayout from "../../components/DaLayout";
import SessionDeleteButton from "../../components/SessionDeleteButton";
import SessionEditForm from "../../components/SessionEditForm";
import { useAuth } from "../../context/AuthContext";
import {
  createSession,
  deleteSession,
  getPromotions,
  getTrainerSessions,
  updateSession,
} from "../../services/sessionService";

function formatCardDateTime(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  const dayMonth = date.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
  });
  const time = date.toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${dayMonth} | ${time}`;
}

function formatEndTime(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function TrainerSessionCards({
  items,
  emptyMessage,
  canManage = false,
  onEdit,
  onDelete,
  onActionError,
}) {
  if (items.length === 0) {
    return (
      <p style={{ margin: "6px 0 18px", color: "#568291", fontSize: "0.95rem" }}>
        {emptyMessage}
      </p>
    );
  }

  return (
    <div style={{ display: "grid", gap: 14, marginBottom: 18 }}>
      {items.map((session) => (
        <article key={session.id} className="da-card da-session-card">
          <div>
            <h3 className="da-session-card__title">{session.title}</h3>
            {session.promotion?.name && (
              <p className="da-session-card__promo">{session.promotion.name}</p>
            )}
            {session.startsAt && session.endsAt && (
              <p className="da-session-card__meta">
                {formatCardDateTime(session.startsAt)} – {formatEndTime(session.endsAt)}
              </p>
            )}
            <p className="da-session-card__meta da-session-card__footer">
              Présents : {session.stats?.present ?? 0}/{session.stats?.total ?? 0}
            </p>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 8,
              minWidth: 120,
            }}
          >
            <Link to={`/trainer/session/${session.id}`} className="da-btn da-btn--primary">
              Gérer
            </Link>

            {canManage && onEdit && (
              <button
                type="button"
                className="da-btn da-btn--primary"
                onClick={() => onEdit(session)}
              >
                Modifier
              </button>
            )}

            {canManage && onDelete && (
              <SessionDeleteButton
                session={session}
                onDelete={onDelete}
                onError={onActionError}
              />
            )}
          </div>
        </article>
      ))}
    </div>
  );
}

export default function TrainerDashboardPage() {
  const { user } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [promotions, setPromotions] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingSession, setEditingSession] = useState(null);

  const [title, setTitle] = useState("");
  const [promotionId, setPromotionId] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("12:00");

  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [formError, setFormError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([getTrainerSessions(), getPromotions()])
      .then(([sessionsData, promosData]) => {
        if (!active) return;
        setSessions(sessionsData);
        setPromotions(promosData);
        if (promosData.length > 0) {
          setPromotionId(promosData[0].id);
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter((s) => {
      const titleMatch = s.title?.toLowerCase().includes(q);
      const promoMatch = s.promotion?.name?.toLowerCase().includes(q);
      return titleMatch || promoMatch;
    });
  }, [sessions, searchQuery]);

  const ongoingSessions = filteredSessions.filter((s) => s.phase === "ongoing");
  const upcomingSessions = filteredSessions.filter((s) => s.phase === "upcoming");
  const lastFinishedSession = filteredSessions
    .filter((s) => s.phase === "finished")
    .slice(0, 1);

  async function handleCreateSession(e) {
    e.preventDefault();
    setFormError("");

    const startsAtDate = new Date(`${date}T${startTime}`);
    const endsAtDate = new Date(`${date}T${endTime}`);

    if (
      !title.trim() ||
      !promotionId ||
      Number.isNaN(startsAtDate.getTime()) ||
      Number.isNaN(endsAtDate.getTime()) ||
      endsAtDate <= startsAtDate
    ) {
      setFormError(
        "Vérifie les informations de la session (titre, date et horaires valides)."
      );
      return;
    }

    setCreating(true);
    try {
      const created = await createSession({
        title,
        promotionId,
        startsAt: startsAtDate.toISOString(),
        endsAt: endsAtDate.toISOString(),
      });
      setSessions((prev) => [created, ...prev]);
      setTitle("");
      setFormOpen(false);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setCreating(false);
    }
  }

  async function handleUpdateSession(sessionId, payload) {
    setActionError("");
    const updated = await updateSession(sessionId, payload);
    setSessions((prev) =>
      prev.map((s) => (s.id === sessionId ? { ...s, ...updated } : s))
    );
    setEditingSession(null);
    return updated;
  }

  async function handleDeleteSession(sessionId) {
    setActionError("");
    await deleteSession(sessionId);
    setSessions((prev) => prev.filter((s) => s.id !== sessionId));
    if (editingSession?.id === sessionId) {
      setEditingSession(null);
    }
  }

  const greeting =
    user?.firstName || user?.lastName
      ? `Bonjour ${user?.firstName ?? ""} ${user?.lastName ?? ""}`.trim()
      : "Bonjour";

  return (
    <DaLayout
      title="Tableau de bord formateur"
      subtitle={greeting}
      bannerAction={
        <button
          type="button"
          className="da-btn da-btn--primary"
          onClick={() => setFormOpen((prev) => !prev)}
        >
          {formOpen ? "Fermer" : "+ Créer une session"}
        </button>
      }
    >
      {formOpen && (
        <section className="da-card" style={{ marginBottom: 22 }}>
          <h2 className="da-session-card__title" style={{ marginBottom: 14 }}>
            Nouvelle session d&apos;émargement
          </h2>

          <form onSubmit={handleCreateSession}>
            <div style={{ marginBottom: 12 }}>
              <label
                htmlFor="session-title"
                style={{ display: "block", fontSize: "0.88rem", marginBottom: 6 }}
              >
                Intitulé du cours
              </label>
              <input
                id="session-title"
                type="text"
                className="da-input"
                placeholder="Ex. Algorithmique"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            <div style={{ marginBottom: 12 }}>
              <label
                htmlFor="session-promotion"
                style={{ display: "block", fontSize: "0.88rem", marginBottom: 6 }}
              >
                Promotion
              </label>
              <select
                id="session-promotion"
                className="da-input"
                value={promotionId}
                onChange={(e) => setPromotionId(e.target.value)}
                required
              >
                {promotions.map((promo) => (
                  <option key={promo.id} value={promo.id}>
                    {promo.name} ({promo.studentCount} étudiants)
                  </option>
                ))}
              </select>
            </div>

            <div style={{ marginBottom: 12 }}>
              <label
                htmlFor="session-date"
                style={{ display: "block", fontSize: "0.88rem", marginBottom: 6 }}
              >
                Date
              </label>
              <input
                id="session-date"
                type="date"
                className="da-input"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>

            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
              <div style={{ flex: 1, minWidth: 140 }}>
                <label
                  htmlFor="session-start"
                  style={{ display: "block", fontSize: "0.88rem", marginBottom: 6 }}
                >
                  Heure de début
                </label>
                <input
                  id="session-start"
                  type="time"
                  className="da-input"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  required
                />
              </div>

              <div style={{ flex: 1, minWidth: 140 }}>
                <label
                  htmlFor="session-end"
                  style={{ display: "block", fontSize: "0.88rem", marginBottom: 6 }}
                >
                  Heure de fin
                </label>
                <input
                  id="session-end"
                  type="time"
                  className="da-input"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  required
                />
              </div>
            </div>

            {formError && (
              <p
                role="alert"
                className="da-status--absent"
                style={{ marginBottom: 12, fontSize: "0.88rem" }}
              >
                {formError}
              </p>
            )}

            <button
              type="submit"
              className="da-btn da-btn--primary"
              disabled={creating || promotions.length === 0}
            >
              {creating ? "Création..." : "Valider la session"}
            </button>
          </form>
        </section>
      )}

      <SessionEditForm
        session={editingSession}
        onSave={handleUpdateSession}
        onCancel={() => setEditingSession(null)}
      />

      <div>
        <label
          htmlFor="session-search"
          style={{
            display: "block",
            fontSize: "0.95rem",
            fontWeight: 500,
            marginBottom: 10,
          }}
        >
          Rechercher une session ou une promotion
        </label>
        <input
          id="session-search"
          type="search"
          className="da-input"
          placeholder="Ex. Algorithme, M1 Cybersécurité"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      {actionError && (
        <p
          role="alert"
          className="da-status--absent"
          style={{ marginTop: 14, fontSize: "0.9rem" }}
        >
          {actionError}
        </p>
      )}

      {loading && (
        <p style={{ marginTop: 20, color: "#568291" }}>Chargement des sessions...</p>
      )}

      {!loading && error && (
        <p role="alert" className="da-status--absent" style={{ marginTop: 20 }}>
          {error}
        </p>
      )}

      {!loading && !error && (
        <>
          <h2 className="da-section-title">En cours ({ongoingSessions.length})</h2>
          <TrainerSessionCards
            items={ongoingSessions}
            canManage
            onEdit={setEditingSession}
            onDelete={handleDeleteSession}
            onActionError={setActionError}
            emptyMessage={
              searchQuery.trim()
                ? "Aucune session en cours ne correspond à la recherche."
                : "Aucune session en cours."
            }
          />

          <h2 className="da-section-title">À venir ({upcomingSessions.length})</h2>
          <TrainerSessionCards
            items={upcomingSessions}
            canManage
            onEdit={setEditingSession}
            onDelete={handleDeleteSession}
            onActionError={setActionError}
            emptyMessage={
              searchQuery.trim()
                ? "Aucune session à venir ne correspond à la recherche."
                : "Aucune session à venir."
            }
          />

          <h2 className="da-section-title">Dernière session terminée</h2>
          <TrainerSessionCards
            items={lastFinishedSession}
            emptyMessage={
              searchQuery.trim()
                ? "Aucune session terminée ne correspond à la recherche."
                : "Aucune session terminée."
            }
          />
        </>
      )}
    </DaLayout>
  );
}
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import AppLayout from "../../components/AppLayout";
import Button from "../../components/Button";
import { useAuth } from "../../context/AuthContext";
import {
  createSession,
  getPromotions,
  getTrainerSessions,
} from "../../services/sessionService";

function formatDateTime(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function SessionList({ items, emptyMessage }) {
  if (items.length === 0) {
    return <p style={{ color: "#6b7280" }}>{emptyMessage}</p>;
  }

  return (
    <ul
      style={{
        listStyle: "none",
        padding: 0,
        margin: 0,
        display: "grid",
        gap: 10,
      }}
    >
      {items.map((session) => (
        <li
          key={session.id}
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            padding: 12,
            border: "1px solid #e5e7eb",
            borderRadius: 6,
          }}
        >
          <div>
            <strong>{session.title}</strong>
            <div style={{ fontSize: "0.875rem", color: "#4b5563" }}>
              {session.promotion?.name} · Présents :{" "}
              {session.stats?.present ?? 0}/{session.stats?.total ?? 0}
              {session.startsAt && session.endsAt && (
                <>
                  {" "}
                  · {formatDateTime(session.startsAt)} – {formatDateTime(session.endsAt)}
                </>
              )}
            </div>
          </div>
          <Link to={`/trainer/session/${session.id}`}>Gérer →</Link>
        </li>
      ))}
    </ul>
  );
}

export default function TrainerDashboardPage() {
  const { user } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [promotions, setPromotions] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [formOpen, setFormOpen] = useState(false);

  const [title, setTitle] = useState("");
  const [promotionId, setPromotionId] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("12:00");

  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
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

  return (
    <AppLayout>
      <div
        className="carte"
        style={{
          marginBottom: 20,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <div>
          <h1>Tableau de bord formateur</h1>
          <p style={{ marginTop: 6 }}>
            Bonjour {user?.firstName} {user?.lastName}
          </p>
        </div>

        <Button type="button" onClick={() => setFormOpen((prev) => !prev)}>
          {formOpen ? "Fermer le formulaire" : "Créer une session"}
        </Button>
      </div>

      {formOpen && (
        <section className="carte" style={{ marginBottom: 20 }}>
          <h2 style={{ fontSize: "1.125rem", marginBottom: 12 }}>
            Nouvelle session d&apos;émargement
          </h2>

          <form onSubmit={handleCreateSession}>
            <div className="champ">
              <label htmlFor="session-title">Intitulé du cours</label>
              <input
                id="session-title"
                type="text"
                placeholder="Ex. Algorithmique"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            <div className="champ">
              <label htmlFor="session-promotion">Promotion</label>
              <select
                id="session-promotion"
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

            <div className="champ">
              <label htmlFor="session-date">Date</label>
              <input
                id="session-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>

            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <div className="champ" style={{ flex: 1, minWidth: 140 }}>
                <label htmlFor="session-start">Heure de début</label>
                <input
                  id="session-start"
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  required
                />
              </div>

              <div className="champ" style={{ flex: 1, minWidth: 140 }}>
                <label htmlFor="session-end">Heure de fin</label>
                <input
                  id="session-end"
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  required
                />
              </div>
            </div>

            {formError && (
              <p role="alert" style={{ color: "#dc2626", marginBottom: 12 }}>
                {formError}
              </p>
            )}

            <Button type="submit" disabled={creating || promotions.length === 0}>
              {creating ? "Création..." : "Valider la session"}
            </Button>
          </form>
        </section>
      )}

      <div className="carte" style={{ marginBottom: 20 }}>
        <label htmlFor="session-search" style={{ display: "block", fontWeight: 600, marginBottom: 8 }}>
          Rechercher une session ou une promotion
        </label>
        <input
          id="session-search"
          type="search"
          placeholder="Ex. Algorithmique, B3 Informatique..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{ width: "100%" }}
        />
      </div>

      {loading && (
        <div className="carte">
          <p>Chargement des sessions...</p>
        </div>
      )}

      {!loading && error && (
        <div className="carte">
          <p role="alert" style={{ color: "#dc2626" }}>
            {error}
          </p>
        </div>
      )}

      {!loading && !error && (
        <>
          <section className="carte" style={{ marginBottom: 16 }}>
            <h2 style={{ fontSize: "1.125rem", marginBottom: 12 }}>
              En cours ({ongoingSessions.length})
            </h2>
            <SessionList
              items={ongoingSessions}
              emptyMessage={
                searchQuery.trim()
                  ? "Aucune session en cours ne correspond à la recherche."
                  : "Aucune session en cours."
              }
            />
          </section>

          <section className="carte" style={{ marginBottom: 16 }}>
            <h2 style={{ fontSize: "1.125rem", marginBottom: 12 }}>
              À venir ({upcomingSessions.length})
            </h2>
            <SessionList
              items={upcomingSessions}
              emptyMessage={
                searchQuery.trim()
                  ? "Aucune session à venir ne correspond à la recherche."
                  : "Aucune session à venir."
              }
            />
          </section>

          <section className="carte">
            <h2 style={{ fontSize: "1.125rem", marginBottom: 12 }}>
              Dernière session terminée
            </h2>
            <SessionList
              items={lastFinishedSession}
              emptyMessage={
                searchQuery.trim()
                  ? "Aucune session terminée ne correspond à la recherche."
                  : "Aucune session terminée."
              }
            />
          </section>
        </>
      )}
    </AppLayout>
  );
}
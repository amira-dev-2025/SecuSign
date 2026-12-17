import { useEffect, useMemo, useState } from "react";
import DaLayout from "../../components/DaLayout";
import {
  getSessionAttendances,
  getTrainerSessions,
} from "../../services/sessionService";

const STATUS_LABELS = {
  absent: "Absent",
  present_scan: "Présent (scan)",
  present_trainer: "Présent (signé via formateur)",
};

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

export default function TrainerHistoryPage() {
  const [sessions, setSessions] = useState([]);
  const [selectedSession, setSelectedSession] = useState(null);
  const [attendances, setAttendances] = useState([]);
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getTrainerSessions()
      .then((data) => {
        if (!active) return;
        const finished = data.filter(
          (s) => s.phase === "finished" || s.status === "closed"
        );
        setSessions(finished);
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
    const query = search.trim().toLowerCase();
    if (!query) return sessions;
    return sessions.filter((s) => {
      const title = (s.title ?? "").toLowerCase();
      const promo = (s.promotion?.name ?? "").toLowerCase();
      return title.includes(query) || promo.includes(query);
    });
  }, [sessions, search]);

  async function handleSelectSession(session) {
    setSelectedSession(session);
    setLoadingDetail(true);
    setError("");
    try {
      const res = await getSessionAttendances(session.id, {
        withSignatures: true,
      });
      setAttendances(res.attendances ?? []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingDetail(false);
    }
  }

  return (
    <DaLayout
      title="HISTORIQUE"
      subtitle="Consulte les sessions terminées et le suivi des présences."
    >
      {error && (
        <div
          role="alert"
          style={{
            marginBottom: 20,
            padding: "12px 16px",
            borderRadius: 12,
            border: "1px solid #dc2626",
            background: "#fef2f2",
            color: "#dc2626",
            fontSize: "0.92rem",
          }}
        >
          {error}
        </div>
      )}

      <div style={{ marginBottom: 24 }}>
        <label
          htmlFor="history-search"
          style={{
            display: "block",
            fontSize: "0.9rem",
            marginBottom: 8,
            color: "#1e2e3a",
          }}
        >
          Rechercher une session ou une promotion
        </label>
        <input
          id="history-search"
          type="text"
          className="da-input"
          placeholder="Ex. Cyber, B3 Informatique"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {loading ? (
        <p style={{ color: "#5c7a8e" }}>Chargement de l&apos;historique...</p>
      ) : (
        <section style={{ marginBottom: 28 }}>
          <h2
            style={{
              fontSize: "1.1rem",
              marginBottom: 14,
              color: "#1e2e3a",
            }}
          >
            Sessions terminées ({filteredSessions.length})
          </h2>

          {filteredSessions.length === 0 ? (
            <p style={{ color: "#5c7a8e" }}>Aucune session terminée.</p>
          ) : (
            <ul
              style={{
                listStyle: "none",
                padding: 0,
                margin: 0,
                display: "grid",
                gap: 12,
              }}
            >
              {filteredSessions.map((session) => {
                const present = session.stats?.present ?? 0;
                const total = session.stats?.total ?? 0;
                const rate = total > 0 ? Math.round((present / total) * 100) : 0;
                const isSelected = selectedSession?.id === session.id;

                return (
                  <li
                    key={session.id}
                    onClick={() => handleSelectSession(session)}
                    style={{
                      padding: "18px 22px",
                      border: isSelected
                        ? "2px solid #2e4352"
                        : "1px solid #2e4352",
                      borderRadius: 16,
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 12,
                      flexWrap: "wrap",
                      cursor: "pointer",
                      background: isSelected ? "#eef4f7" : "#ffffff",
                      transition: "background 0.15s ease",
                    }}
                  >
                    <div>
                      <strong style={{ color: "#1e2e3a", fontSize: "1rem" }}>
                        {session.title}
                      </strong>
                      <div
                        style={{
                          fontSize: "0.88rem",
                          color: "#5c7a8e",
                          marginTop: 4,
                        }}
                      >
                        <span style={{ color: "#1e2e3a", fontWeight: 500 }}>
                          {session.promotion?.name}
                        </span>{" "}
                        · {formatDate(session.startsAt)} |{" "}
                        {formatTime(session.startsAt)} –{" "}
                        {formatTime(session.endsAt)}
                      </div>
                    </div>

                    <span
                      className="da-btn"
                      style={{
                        fontSize: "0.82rem",
                        padding: "6px 16px",
                        pointerEvents: "none",
                      }}
                    >
                      {present}/{total} ({rate}%)
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {selectedSession && (
        <section
          style={{
            border: "1px solid #2e4352",
            borderRadius: 16,
            padding: "20px 24px",
            background: "#ffffff",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 8,
              marginBottom: 16,
            }}
          >
            <h2
              style={{
                margin: 0,
                fontSize: "1.12rem",
                color: "#1e2e3a",
              }}
            >
              Suivi — {selectedSession.title} ({selectedSession.promotion?.name})
            </h2>
            <button
              type="button"
              onClick={() => setSelectedSession(null)}
              className="da-btn"
              style={{ fontSize: "0.8rem", padding: "5px 14px" }}
            >
              Fermer
            </button>
          </div>

          {loadingDetail ? (
            <p style={{ color: "#5c7a8e", margin: 0 }}>
              Chargement des présences...
            </p>
          ) : attendances.length === 0 ? (
            <p style={{ color: "#5c7a8e", margin: 0 }}>
              Aucun étudiant inscrit dans cette promotion.
            </p>
          ) : (
            <ul
              style={{
                listStyle: "none",
                padding: 0,
                margin: 0,
                display: "grid",
                gap: 8,
              }}
            >
              {attendances.map((row) => {
                const isPresent = row.status !== "absent";
                return (
                  <li
                    key={row.student.id}
                    style={{
                      padding: "10px 14px",
                      borderRadius: 10,
                      background: "#f4f7f9",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 12,
                      flexWrap: "wrap",
                    }}
                  >
                    <div>
                      <strong style={{ color: "#1e2e3a", fontSize: "0.95rem" }}>
                        {row.student.firstName} {row.student.lastName}
                      </strong>
                      <div
                        style={{
                          fontSize: "0.85rem",
                          color: isPresent ? "#15803d" : "#5c7a8e",
                          marginTop: 2,
                        }}
                      >
                        {STATUS_LABELS[row.status] ?? "Absent"}
                      </div>
                    </div>

                    {row.signature && (
                      <img
                        src={row.signature}
                        alt={`Signature de ${row.student.firstName} ${row.student.lastName}`}
                        style={{
                          height: 44,
                          border: "1px solid #cbd5e1",
                          borderRadius: 6,
                          background: "#ffffff",
                        }}
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </DaLayout>
  );
}
import { useEffect, useState } from "react";
import AppLayout from "../../components/AppLayout";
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
    <AppLayout>
      <div className="carte" style={{ marginBottom: 20 }}>
        <h1>Historique des sessions</h1>
        <p style={{ marginTop: 6, color: "#4b5563" }}>
          Consultez les sessions terminées et le suivi des présences.
        </p>
      </div>

      {error && (
        <div className="carte" style={{ marginBottom: 16 }}>
          <p role="alert" style={{ color: "#dc2626" }}>
            {error}
          </p>
        </div>
      )}

      {loading ? (
        <div className="carte">
          <p>Chargement de l&apos;historique...</p>
        </div>
      ) : (
        <section className="carte" style={{ marginBottom: 20 }}>
          <h2 style={{ fontSize: "1.125rem", marginBottom: 12 }}>
            Sessions terminées ({sessions.length})
          </h2>

          {sessions.length === 0 ? (
            <p style={{ color: "#6b7280" }}>Aucune session terminée.</p>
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
                const present = session.stats?.present ?? 0;
                const total = session.stats?.total ?? 0;
                const rate = total > 0 ? Math.round((present / total) * 100) : 0;

                return (
                  <li
                    key={session.id}
                    onClick={() => handleSelectSession(session)}
                    style={{
                      padding: 12,
                      border: "1px solid #e5e7eb",
                      borderRadius: 6,
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 12,
                      flexWrap: "wrap",
                      cursor: "pointer",
                      background:
                        selectedSession?.id === session.id ? "#f9fafb" : "#fff",
                    }}
                  >
                    <div>
                      <strong>{session.title}</strong>
                      <div style={{ fontSize: "0.875rem", color: "#4b5563" }}>
                        {session.promotion?.name} · {formatDate(session.startsAt)} (
                        {formatTime(session.startsAt)} – {formatTime(session.endsAt)})
                      </div>
                    </div>

                    <span style={{ fontSize: "0.875rem", fontWeight: 600 }}>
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
        <section className="carte">
          <h2 style={{ fontSize: "1.125rem", marginBottom: 12 }}>
            Suivi — {selectedSession.title} ({selectedSession.promotion?.name})
          </h2>

          {loadingDetail ? (
            <p>Chargement des présences...</p>
          ) : attendances.length === 0 ? (
            <p style={{ color: "#6b7280" }}>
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
                      padding: 12,
                      border: "1px solid #e5e7eb",
                      borderRadius: 6,
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 12,
                      flexWrap: "wrap",
                    }}
                  >
                    <div>
                      <strong>
                        {row.student.firstName} {row.student.lastName}
                      </strong>
                      <div
                        style={{
                          fontSize: "0.875rem",
                          color: isPresent ? "#15803d" : "#4b5563",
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
                          border: "1px solid #e5e7eb",
                          borderRadius: 4,
                          background: "#fff",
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
    </AppLayout>
  );
}
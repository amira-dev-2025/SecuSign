import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AppLayout from "../../components/AppLayout";
import { getStudentSessions } from "../../services/sessionService";

export default function StudentHistoryPage() {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getStudentSessions()
      .then((data) => {
        if (!active) return;
        setSessions(data.filter((s) => s.phase === "finished"));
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

  return (
    <AppLayout>
      <div className="carte" style={{ marginBottom: 20 }}>
        <h1>Historique des présences</h1>
        <p style={{ marginTop: 6, color: "#4b5563" }}>
          <Link to="/student">← Retour à mes sessions</Link>
        </p>
      </div>

      <section className="carte">
        {loading && <p>Chargement de l&apos;historique...</p>}

        {!loading && error && (
          <p role="alert" style={{ color: "#dc2626" }}>
            {error}
          </p>
        )}

        {!loading && !error && sessions.length === 0 && (
          <p style={{ color: "#6b7280" }}>Aucune session passée.</p>
        )}

        {!loading && !error && sessions.length > 0 && (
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
              const isPresent =
                session.myStatus === "present" ||
                session.myStatus === "present_scan" ||
                session.myStatus === "present_trainer";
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
                  }}
                >
                  <div>
                    <strong>{session.title}</strong>
                    <div style={{ fontSize: "0.875rem", color: "#4b5563" }}>
                      {session.promotion?.name}
                    </div>
                  </div>
                  <span
                    style={{
                      fontWeight: 600,
                      color: isPresent ? "#15803d" : "#b91c1c",
                    }}
                  >
                    {isPresent ? "Présent" : "Absent"}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </AppLayout>
  );
}
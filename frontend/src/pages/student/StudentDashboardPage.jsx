import { useEffect, useState } from "react";
import AppLayout from "../../components/AppLayout";
import { useAuth } from "../../context/AuthContext";
import { getTrainerSessions } from "../../services/sessionService";

export default function StudentDashboardPage() {
  const { user } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getTrainerSessions()
      .then((data) => {
        if (active) setSessions(data);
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
        <h1>Tableau de bord étudiant</h1>
        <p style={{ marginTop: 6 }}>
          Bonjour {user?.firstName} {user?.lastName} — voici vos sessions.
        </p>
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
        <section className="carte">
          <h2 style={{ fontSize: "1.125rem", marginBottom: 12 }}>
            Mes sessions ({sessions.length})
          </h2>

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
              const isPresent = session.studentStatus === "present";

              return (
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
                      {session.promotionName}
                    </div>
                  </div>

                  <span
                    style={{
                      fontSize: "0.875rem",
                      fontWeight: 600,
                      color: isPresent ? "#16a34a" : "#dc2626",
                    }}
                  >
                    {isPresent ? "Présent" : "Absent"}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </AppLayout>
  );
}
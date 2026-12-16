import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AppLayout from "../../components/AppLayout";
import { useAuth } from "../../context/AuthContext";
import { getStudentSessions } from "../../services/sessionService";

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
      {items.map((session) => {
        const status = session.myStatus ?? session.studentStatus ?? "absent";
        const isPresent =
          status === "present" ||
          status === "present_scan" ||
          status === "present_trainer";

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
                {session.promotion?.name ?? session.promotionName}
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
  );
}

export default function StudentDashboardPage() {
  const { user } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getStudentSessions()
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

  const ongoingSessions = sessions.filter((s) => s.phase === "ongoing");
  const upcomingSessions = sessions.filter((s) => s.phase === "upcoming");
  const lastFinishedSession = sessions
    .filter((s) => s.phase === "finished")
    .slice(0, 1);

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
        <>
          <section className="carte" style={{ marginBottom: 16 }}>
            <h2 style={{ fontSize: "1.125rem", marginBottom: 12 }}>
              En cours ({ongoingSessions.length})
            </h2>
            <SessionList
              items={ongoingSessions}
              emptyMessage="Aucune session en cours ou à venir."
            />
          </section>

          <section className="carte" style={{ marginBottom: 16 }}>
            <h2 style={{ fontSize: "1.125rem", marginBottom: 12 }}>
              À venir ({upcomingSessions.length})
            </h2>
            <SessionList
              items={upcomingSessions}
              emptyMessage="Aucune session en cours ou à venir."
            />
          </section>

          <section className="carte">
            <h2 style={{ fontSize: "1.125rem", marginBottom: 12 }}>
              Dernière session terminée
            </h2>
            <SessionList
              items={lastFinishedSession}
              emptyMessage="Aucune session terminée."
            />
            <div style={{ marginTop: 12 }}>
              <Link to="/student/history">Voir tout l&apos;historique →</Link>
            </div>
          </section>
        </>
      )}
    </AppLayout>
  );
}
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import DaLayout from "../../components/DaLayout";
import { useAuth } from "../../context/AuthContext";
import { getStudentSessions } from "../../services/sessionService";
import { useIsMobile } from "../../hooks/useIsMobile";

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

function SessionList({ items, emptyMessage }) {
  if (items.length === 0) {
    return <p style={{ color: "#5c7a8e", margin: 0 }}>{emptyMessage}</p>;
  }

  return (
    <ul
      style={{
        listStyle: "none",
        padding: 0,
        margin: 0,
        display: "grid",
        gap: 12,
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
              flexWrap: "wrap",
              padding: "16px 20px",
              border: "1px solid #2e4352",
              borderRadius: 16,
              background: "#ffffff",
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
                  {session.promotion?.name ?? session.promotionName}
                </span>
                {session.startsAt && (
                  <>
                    {" "}
                    · {formatDate(session.startsAt)} |{" "}
                    {formatTime(session.startsAt)}
                    {session.endsAt ? ` – ${formatTime(session.endsAt)}` : ""}
                  </>
                )}
              </div>
            </div>

            <span
              style={{
                fontSize: "0.82rem",
                fontWeight: 600,
                padding: "5px 14px",
                borderRadius: 999,
                border: isPresent ? "1px solid #15803d" : "1px solid #dc2626",
                background: isPresent ? "#f0fdf4" : "#fef2f2",
                color: isPresent ? "#15803d" : "#dc2626",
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
  const navigate = useNavigate();
  const isMobile = useIsMobile();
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
    <DaLayout
      title="ACCUEIL"
      subtitle={`Bonjour ${user?.firstName ?? ""} ${user?.lastName ?? ""} — voici tes sessions.`}
      bannerAction={
        isMobile ? (
          <button
            type="button"
            className="da-btn"
            onClick={() => navigate("/student/scan")}
            style={{ whiteSpace: "nowrap" }}
          >
            Scanner un QR code
          </button>
        ) : null
      }
    >
      {loading && <p style={{ color: "#5c7a8e" }}>Chargement des sessions...</p>}

      {!loading && error && (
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

      {!loading && !error && (
        <div style={{ display: "grid", gap: 28 }}>
          <section>
            <h2
              style={{
                fontSize: "1.1rem",
                marginBottom: 12,
                color: "#1e2e3a",
              }}
            >
              En cours ({ongoingSessions.length})
            </h2>
            <SessionList
              items={ongoingSessions}
              emptyMessage="Aucune session en cours."
            />
          </section>

          <section>
            <h2
              style={{
                fontSize: "1.1rem",
                marginBottom: 12,
                color: "#1e2e3a",
              }}
            >
              À venir ({upcomingSessions.length})
            </h2>
            <SessionList
              items={upcomingSessions}
              emptyMessage="Aucune session à venir."
            />
          </section>

          <section>
            <h2
              style={{
                fontSize: "1.1rem",
                marginBottom: 12,
                color: "#1e2e3a",
              }}
            >
              Dernière session terminée
            </h2>
            <SessionList
              items={lastFinishedSession}
              emptyMessage="Aucune session terminée."
            />
          </section>
        </div>
      )}
    </DaLayout>
  );
}
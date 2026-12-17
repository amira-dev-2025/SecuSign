import { useEffect, useMemo, useState } from "react";
import DaLayout from "../../components/DaLayout";
import { getStudentSessions } from "../../services/sessionService";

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

export default function StudentHistoryPage() {
  const [sessions, setSessions] = useState([]);
  const [search, setSearch] = useState("");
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

  const filteredSessions = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return sessions;
    return sessions.filter((s) =>
      (s.title ?? "").toLowerCase().includes(query)
    );
  }, [sessions, search]);

  return (
    <DaLayout
      title="HISTORIQUE"
      subtitle="Consulte tes sessions passées et ton statut de présence."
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
          htmlFor="student-history-search"
          style={{
            display: "block",
            fontSize: "0.9rem",
            marginBottom: 8,
            color: "#1e2e3a",
          }}
        >
          Rechercher une session
        </label>
        <input
          id="student-history-search"
          type="text"
          className="da-input"
          placeholder="Ex. Cybersécurité, Réseaux"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {loading ? (
        <p style={{ color: "#5c7a8e" }}>Chargement de l&apos;historique...</p>
      ) : (
        <section>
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
            <p style={{ color: "#5c7a8e", margin: 0 }}>
              Aucune session passée.
            </p>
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
                const status =
                  session.myStatus ?? session.studentStatus ?? "absent";
                const isPresent =
                  status === "present" ||
                  status === "present_scan" ||
                  status === "present_trainer";

                return (
                  <li
                    key={session.id}
                    style={{
                      padding: "16px 20px",
                      border: "1px solid #2e4352",
                      borderRadius: 16,
                      background: "#ffffff",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 12,
                      flexWrap: "wrap",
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
                            {session.endsAt
                              ? ` – ${formatTime(session.endsAt)}`
                              : ""}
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
                        border: isPresent
                          ? "1px solid #15803d"
                          : "1px solid #dc2626",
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
          )}
        </section>
      )}
    </DaLayout>
  );
}
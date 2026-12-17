import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import DaLayout from "../../components/DaLayout";
import SignaturePad from "../../components/SignaturePad";
import {
  closeSessionQr,
  getSessionAttendances,
  getSessionById,
  openSessionQr,
  updateStudentAttendance,
} from "../../services/sessionService";

const QR_LABELS = {
  not_started: "Non démarré",
  active: "Actif (émargement ouvert)",
  expired: "Expiré / Clôturé",
};

const STATUS_LABELS = {
  absent: "Absent",
  present_scan: "Présent (scan)",
  present_trainer: "Présent (signé via formateur)",
};

function formatRemaining(ms) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

export default function TrainerSessionPage() {
  const params = useParams();
  const navigate = useNavigate();
  const sessionId = params.sessionId ?? params.id;

  const [session, setSession] = useState(null);
  const [attendances, setAttendances] = useState([]);
  const [stats, setStats] = useState({ present: 0, total: 0 });

  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState("");

  const [remainingMs, setRemainingMs] = useState(0);
  const [qrStep, setQrStep] = useState(0);

  // Modale de signature de secours sur le poste du formateur
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [backupSignature, setBackupSignature] = useState("");
  const [modalError, setModalError] = useState("");
  const [savingBackup, setSavingBackup] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    Promise.all([getSessionById(sessionId), getSessionAttendances(sessionId)])
      .then(([sessionData, attendanceData]) => {
        if (!active) return;
        setSession(sessionData);
        setAttendances(attendanceData.attendances ?? []);
        setStats(
          attendanceData.stats ??
            sessionData.stats ?? { present: 0, total: 0 }
        );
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
  }, [sessionId]);

  // Compte à rebours des 15 minutes + expiration auto du QR
  useEffect(() => {
    if (session?.qr?.state !== "active" || !session?.qr?.expiresAt) return;

    const expiresAtMs = new Date(session.qr.expiresAt).getTime();

    const updateCountdown = () => {
      const diff = expiresAtMs - Date.now();
      if (diff <= 0) {
        setRemainingMs(0);
        getSessionById(session.id)
          .then((fresh) => {
            setSession({
              ...fresh,
              qr: { ...fresh.qr, state: "expired" },
            });
          })
          .catch(() => {});
      } else {
        setRemainingMs(diff);
      }
    };

    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);
    return () => clearInterval(timer);
  }, [session?.id, session?.qr?.state, session?.qr?.expiresAt]);

  // Rotation du QR code toutes les 8 secondes
  useEffect(() => {
    if (session?.qr?.state !== "active") return;
    setQrStep(Math.floor(Date.now() / 8000));
    const rotator = setInterval(() => {
      setQrStep(Math.floor(Date.now() / 8000));
    }, 8000);
    return () => clearInterval(rotator);
  }, [session?.qr?.state]);

  // Clôture automatique à l'heure de fin (endsAt)
  useEffect(() => {
    if (!session?.endsAt || session.status === "closed") return;
    const endMs = new Date(session.endsAt).getTime();
    if (!Number.isFinite(endMs)) return;

    const delayMs = endMs - Date.now();
    if (delayMs <= 0) {
      closeSessionQr(session.id).then(setSession).catch(() => {});
      return;
    }

    const endTimer = setTimeout(() => {
      closeSessionQr(session.id).then(setSession).catch(() => {});
    }, delayMs);

    return () => clearTimeout(endTimer);
  }, [session?.id, session?.endsAt, session?.status]);

  async function handleOpenQr() {
    if (!session) return;
    setUpdating(true);
    setError("");
    try {
      const updated = await openSessionQr(session.id);
      setSession(updated);
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdating(false);
    }
  }

  function openBackupModal(student) {
    setSelectedStudent(student);
    setBackupSignature("");
    setModalError("");
  }

  function closeBackupModal() {
    setSelectedStudent(null);
    setBackupSignature("");
    setModalError("");
  }

  async function handleConfirmBackupSignature(e) {
    e.preventDefault();
    if (!selectedStudent || !session) return;
    if (!backupSignature) {
      setModalError("L'étudiant doit apposer sa signature avant validation.");
      return;
    }

    setSavingBackup(true);
    setModalError("");
    try {
      const res = await updateStudentAttendance(
        session.id,
        selectedStudent.id,
        {
          status: "present_trainer",
          signature: backupSignature,
        }
      );

      setAttendances((prev) =>
        prev.map((row) =>
          row.student.id === selectedStudent.id
            ? {
                ...row,
                status: res.attendance.status,
                signedAt: res.attendance.signedAt,
              }
            : row
        )
      );
      if (res.stats) setStats(res.stats);
      closeBackupModal();
    } catch (err) {
      setModalError(err.message);
    } finally {
      setSavingBackup(false);
    }
  }

  const qrState = session?.qr?.state ?? "not_started";
  const isSessionClosed =
    session?.status === "closed" || session?.phase === "finished";
  const signUrl = session
    ? `${window.location.origin}/student/scan?session=${session.id}&token=${qrStep}`
    : "";

  return (
    <DaLayout
      title={session ? session.title.toUpperCase() : "SESSION"}
      subtitle={
        session
          ? `Promotion : ${session.promotion?.name ?? ""} · Présents : ${stats.present} / ${stats.total}`
          : "Détails et émargement de la session."
      }
      bannerAction={
        <button
          type="button"
          className="da-btn"
          onClick={() => navigate("/trainer")}
          style={{ whiteSpace: "nowrap" }}
        >
          ← Retour à l&apos;accueil
        </button>
      }
    >
      {loading && (
        <p style={{ color: "#5c7a8e", margin: 0 }}>Chargement de la session...</p>
      )}

      {!loading && error && !session && (
        <div
          role="alert"
          style={{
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

      {!loading && session && (
        <div style={{ display: "grid", gap: 28 }}>
          <section
            style={{
              padding: "20px 22px",
              border: "1px solid #2e4352",
              borderRadius: 16,
              background: "#ffffff",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
                flexWrap: "wrap",
              }}
            >
              <div style={{ display: "grid", gap: 6 }}>
                <div style={{ fontSize: "0.92rem", color: "#5c7a8e" }}>
                  État QR :{" "}
                  <strong style={{ color: "#1e2e3a" }}>
                    {QR_LABELS[qrState] ?? qrState}
                  </strong>{" "}
                  · Session :{" "}
                  <strong style={{ color: "#1e2e3a" }}>
                    {isSessionClosed ? "Clôturée" : "Ouverte"}
                  </strong>
                </div>
                <div style={{ fontSize: "0.84rem", color: "#5c7a8e" }}>
                  Le QR code est actif pendant 15 minutes et la session se clôture
                  automatiquement à l&apos;heure de fin.
                </div>
              </div>

              {qrState === "not_started" && !isSessionClosed && (
                <button
                  type="button"
                  className="da-btn"
                  onClick={handleOpenQr}
                  disabled={updating}
                >
                  {updating ? "Ouverture..." : "Lancer le QR code (15 min)"}
                </button>
              )}
            </div>

            {error && (
              <div
                role="alert"
                style={{
                  marginTop: 14,
                  padding: "12px 16px",
                  borderRadius: 12,
                  border: "1px solid #dc2626",
                  background: "#fef2f2",
                  color: "#dc2626",
                  fontSize: "0.9rem",
                }}
              >
                {error}
              </div>
            )}

            {qrState === "active" && !isSessionClosed && (
              <div
                style={{
                  marginTop: 22,
                  padding: 20,
                  border: "1px dashed #2e4352",
                  borderRadius: 16,
                  background: "#f8fafc",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 12,
                  textAlign: "center",
                }}
              >
                <p style={{ fontWeight: 600, color: "#1e2e3a", margin: 0 }}>
                  Scannez ce QR code pour signer · Temps restant :{" "}
                  <span>{formatRemaining(remainingMs)}</span>
                </p>
                <QRCodeSVG value={signUrl} size={200} />
                <p style={{ fontSize: "0.82rem", color: "#5c7a8e", margin: 0 }}>
                  Code renouvelé automatiquement toutes les 8 secondes
                </p>
                <p
                  style={{
                    fontSize: "0.84rem",
                    color: "#5c7a8e",
                    wordBreak: "break-all",
                    margin: 0,
                  }}
                >
                  Lien direct (test) :{" "}
                  <a href={signUrl} style={{ color: "#2e4352" }}>
                    {signUrl}
                  </a>
                </p>
              </div>
            )}

            {qrState === "expired" && !isSessionClosed && (
              <p style={{ marginTop: 14, marginBottom: 0, color: "#5c7a8e" }}>
                Le QR code est expiré. La session reste ouverte pour
                l&apos;émargement manuel de secours.
              </p>
            )}
          </section>

          <section>
            <h2
              style={{
                fontSize: "1.1rem",
                marginBottom: 14,
                color: "#1e2e3a",
              }}
            >
              Présences en direct ({stats.present}/{stats.total})
            </h2>

            {attendances.length === 0 ? (
              <p style={{ color: "#5c7a8e", margin: 0 }}>
                Aucun étudiant n&apos;est encore inscrit dans cette promotion.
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
                {attendances.map((row) => {
                  const isPresent = row.status !== "absent";
                  return (
                    <li
                      key={row.student.id}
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
                          {row.student.firstName} {row.student.lastName}
                        </strong>
                        <div style={{ marginTop: 6 }}>
                          <span
                            style={{
                              fontSize: "0.82rem",
                              fontWeight: 600,
                              padding: "4px 12px",
                              borderRadius: 999,
                              border: isPresent
                                ? "1px solid #15803d"
                                : "1px solid #dc2626",
                              background: isPresent ? "#f0fdf4" : "#fef2f2",
                              color: isPresent ? "#15803d" : "#dc2626",
                              display: "inline-block",
                            }}
                          >
                            {STATUS_LABELS[row.status] ?? "Absent"}
                          </span>
                        </div>
                      </div>

                      {!isPresent && !isSessionClosed && (
                        <button
                          type="button"
                          className="da-btn"
                          onClick={() => openBackupModal(row.student)}
                        >
                          Signer
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {selectedStudent && (
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="backup-modal-title"
              style={{
                position: "fixed",
                inset: 0,
                background: "rgba(30, 46, 58, 0.5)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: 16,
                zIndex: 50,
              }}
            >
              <div
                style={{
                  width: "100%",
                  maxWidth: 460,
                  padding: "22px 24px",
                  border: "1px solid #2e4352",
                  borderRadius: 16,
                  background: "#ffffff",
                }}
              >
                <h2
                  id="backup-modal-title"
                  style={{ fontSize: "1.125rem", margin: 0, color: "#1e2e3a" }}
                >
                  Signature de secours — {selectedStudent.firstName}{" "}
                  {selectedStudent.lastName}
                </h2>
                <p
                  style={{
                    marginTop: 6,
                    fontSize: "0.88rem",
                    color: "#5c7a8e",
                  }}
                >
                  L&apos;étudiant signe dans le cadre ci-dessous sur ce poste.
                </p>

                <form
                  onSubmit={handleConfirmBackupSignature}
                  style={{ marginTop: 16 }}
                >
                  <SignaturePad onChange={setBackupSignature} />

                  {modalError && (
                    <div
                      role="alert"
                      style={{
                        marginTop: 12,
                        padding: "10px 14px",
                        borderRadius: 12,
                        border: "1px solid #dc2626",
                        background: "#fef2f2",
                        color: "#dc2626",
                        fontSize: "0.88rem",
                      }}
                    >
                      {modalError}
                    </div>
                  )}

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "flex-end",
                      gap: 10,
                      marginTop: 18,
                      flexWrap: "wrap",
                    }}
                  >
                    <button
                      type="button"
                      className="da-btn"
                      onClick={closeBackupModal}
                      disabled={savingBackup}
                    >
                      Annuler
                    </button>
                    <button
                      type="submit"
                      className="da-btn"
                      disabled={savingBackup || !backupSignature}
                    >
                      {savingBackup ? "Validation..." : "Valider"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}
    </DaLayout>
  );
}
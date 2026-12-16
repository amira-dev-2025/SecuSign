import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import AppLayout from "../../components/AppLayout";
import Button from "../../components/Button";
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

  async function handleCloseSession() {
    if (!session) return;
    setUpdating(true);
    setError("");
    try {
      const updated = await closeSessionQr(session.id);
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
  const isSessionClosed = session?.status === "closed" || session?.phase === "finished";
  const signUrl = session
    ? `${window.location.origin}/student/scan?session=${session.id}&token=${qrStep}`
    : "";

  return (
    <AppLayout>
      <div style={{ marginBottom: 16 }}>
        <Link to="/trainer">← Retour à l&apos;accueil</Link>
      </div>

      {loading && (
        <div className="carte">
          <p>Chargement de la session...</p>
        </div>
      )}

      {!loading && error && !session && (
        <div className="carte">
          <p role="alert" style={{ color: "#dc2626" }}>
            {error}
          </p>
        </div>
      )}

      {!loading && session && (
        <>
          <div className="carte" style={{ marginBottom: 20 }}>
            <h1>{session.title}</h1>
            <p style={{ marginTop: 6 }}>
              Promotion : <strong>{session.promotion?.name}</strong> · Présents :{" "}
              <strong>
                {stats.present} / {stats.total}
              </strong>
            </p>
            <p style={{ marginTop: 6 }}>
              État QR : <strong>{QR_LABELS[qrState] ?? qrState}</strong> · Session :{" "}
              <strong>{isSessionClosed ? "Clôturée" : "Ouverte"}</strong>
            </p>

            {error && (
              <p role="alert" style={{ color: "#dc2626", marginTop: 12 }}>
                {error}
              </p>
            )}

            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 18 }}>
              {qrState === "not_started" && !isSessionClosed && (
                <Button type="button" onClick={handleOpenQr} disabled={updating}>
                  {updating ? "Ouverture..." : "Lancer le QR code (15 min)"}
                </Button>
              )}

              {!isSessionClosed && (
                <Button
                  type="button"
                  onClick={handleCloseSession}
                  disabled={updating}
                >
                  {updating ? "Clôture..." : "Clôturer la session"}
                </Button>
              )}
            </div>

            {qrState === "active" && !isSessionClosed && (
              <div
                style={{
                  marginTop: 24,
                  padding: 20,
                  border: "1px dashed #6b7280",
                  borderRadius: 8,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 12,
                }}
              >
                <p style={{ fontWeight: 600 }}>
                  Scannez ce QR code pour signer · Temps restant :{" "}
                  <span>{formatRemaining(remainingMs)}</span>
                </p>
                <QRCodeSVG value={signUrl} size={200} />
                <p style={{ fontSize: "0.8rem", color: "#6b7280" }}>
                  Code renouvelé automatiquement toutes les 8 secondes
                </p>
                <p
                  style={{
                    fontSize: "0.85rem",
                    color: "#4b5563",
                    wordBreak: "break-all",
                  }}
                >
                  Lien direct (test) : <a href={signUrl}>{signUrl}</a>
                </p>
              </div>
            )}

            {qrState === "expired" && !isSessionClosed && (
              <p style={{ marginTop: 14, color: "#6b7280" }}>
                Le QR code est expiré. La session reste ouverte pour l&apos;émargement manuel de secours.
              </p>
            )}
          </div>

          <section className="carte">
            <h2 style={{ fontSize: "1.125rem", marginBottom: 12 }}>
              Présences en direct ({stats.present}/{stats.total})
            </h2>

            {attendances.length === 0 ? (
              <p style={{ color: "#6b7280" }}>
                Aucun étudiant n&apos;est encore inscrit dans cette promotion.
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
                            fontWeight: isPresent ? 600 : 400,
                          }}
                        >
                          {STATUS_LABELS[row.status] ?? "Absent"}
                        </div>
                      </div>

                      {!isPresent && !isSessionClosed && (
                        <Button
                          type="button"
                          onClick={() => openBackupModal(row.student)}
                        >
                          Signer
                        </Button>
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
                background: "rgba(17, 24, 39, 0.45)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: 16,
                zIndex: 50,
              }}
            >
              <div
                className="carte"
                style={{ width: "100%", maxWidth: 460, margin: 0 }}
              >
                <h2 id="backup-modal-title" style={{ fontSize: "1.125rem" }}>
                  Signature de secours — {selectedStudent.firstName}{" "}
                  {selectedStudent.lastName}
                </h2>
                <p style={{ marginTop: 6, fontSize: "0.875rem", color: "#4b5563" }}>
                  L&apos;étudiant signe dans le cadre ci-dessous sur ce poste.
                </p>

                <form onSubmit={handleConfirmBackupSignature} style={{ marginTop: 16 }}>
                  <SignaturePad onChange={setBackupSignature} />

                  {modalError && (
                    <p role="alert" style={{ color: "#dc2626", marginTop: 10 }}>
                      {modalError}
                    </p>
                  )}

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "flex-end",
                      gap: 10,
                      marginTop: 16,
                    }}
                  >
                    <Button
                      type="button"
                      onClick={closeBackupModal}
                      disabled={savingBackup}
                    >
                      Annuler
                    </Button>
                    <Button
                      type="submit"
                      disabled={savingBackup || !backupSignature}
                    >
                      {savingBackup ? "Validation..." : "Valider"}
                    </Button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </>
      )}
    </AppLayout>
  );
}
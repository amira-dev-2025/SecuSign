import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import AppLayout from "../../components/AppLayout";
import Button from "../../components/Button";
import {
  closeSessionQr,
  getSessionById,
  openSessionQr,
} from "../../services/sessionService";

const QR_LABELS = {
  not_started: "Non démarré",
  active: "Actif (émargement ouvert)",
  expired: "Clôturé définitivement",
};

function formatRemaining(ms) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

export default function TrainerSessionPage() {
  const { id } = useParams();
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState("");
  const [remainingMs, setRemainingMs] = useState(0);
  const [qrStep, setQrStep] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    getSessionById(id)
      .then((data) => {
        if (active) setSession(data);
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
  }, [id]);

  // Compte à rebours des 15 minutes + clôture automatique à 0
  useEffect(() => {
    if (session?.qr?.state !== "active" || !session?.qr?.expiresAt) return;

    const expiresAtMs = new Date(session.qr.expiresAt).getTime();

    const updateCountdown = () => {
      const diff = expiresAtMs - Date.now();
      if (diff <= 0) {
        setRemainingMs(0);
        closeSessionQr(session.id).then(setSession).catch(() => {});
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

  async function handleCloseQr() {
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

  const qrState = session?.qr?.state ?? "not_started";
  const signUrl = session
    ? `${window.location.origin}/sign/${session.id}?t=${qrStep}`
    : "";

  return (
    <AppLayout>
      <div style={{ marginBottom: 16 }}>
        <Link to="/trainer">← Retour aux sessions</Link>
      </div>

      {loading && (
        <div className="carte">
          <p>Chargement de la session...</p>
        </div>
      )}

      {!loading && error && (
        <div className="carte">
          <p role="alert" style={{ color: "#dc2626" }}>
            {error}
          </p>
        </div>
      )}

      {!loading && session && (
        <div className="carte">
          <h1>{session.title}</h1>
          <p style={{ marginTop: 6 }}>
            Promotion : <strong>{session.promotion?.name}</strong> · Présents :{" "}
            <strong>
              {session.stats?.present ?? 0} / {session.stats?.total ?? 0}
            </strong>
          </p>
          <p style={{ marginTop: 6 }}>
            État QR : <strong>{QR_LABELS[qrState] ?? qrState}</strong>
          </p>

          {qrState === "not_started" && (
            <div style={{ marginTop: 20 }}>
              <Button type="button" onClick={handleOpenQr} disabled={updating}>
                {updating ? "Ouverture..." : "Ouvrir l'émargement (15 min)"}
              </Button>
            </div>
          )}

          {qrState === "active" && (
            <>
              <div style={{ marginTop: 20 }}>
                <Button type="button" onClick={handleCloseQr} disabled={updating}>
                  {updating ? "Clôture..." : "Clôturer définitivement l'émargement"}
                </Button>
              </div>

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
            </>
          )}

          {qrState === "expired" && (
            <p style={{ marginTop: 16, color: "#6b7280" }}>
              Cet émargement est clôturé et ne peut plus être rouvert.
            </p>
          )}
        </div>
      )}
    </AppLayout>
  );
}
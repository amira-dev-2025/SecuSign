import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import DaLayout from "../../components/DaLayout";
import { scanSessionQr } from "../../services/sessionService";
import { useIsMobile } from "../../hooks/useIsMobile";

function parseQrPayload(rawValue) {
  try {
    const url = new URL(rawValue);
    const sessionId = url.searchParams.get("session");
    const token = url.searchParams.get("token");
    if (!sessionId || !token) return null;
    return { sessionId, token };
  } catch {
    return null;
  }
}

export default function ScanQRPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const isMobile = useIsMobile();

  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [error, setError] = useState("");
  const [cameraBlocked, setCameraBlocked] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [manualUrl, setManualUrl] = useState("");

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }

  async function processScannedValue(rawValue) {
    setError("");
    const parsed = parseQrPayload(rawValue);
    if (!parsed) {
      setError(
        "Ce QR code n'est pas valide pour cette application. Rapproche toi de ton formateur."
      );
      return;
    }

    stopCamera();
    setScanning(true);
    try {
      const result = await scanSessionQr(parsed.sessionId, parsed.token);
      navigate(`/student/sign/${parsed.sessionId}`, {
        state: {
          signTicket: result.signTicket,
          session: result.session,
        },
      });
    } catch (err) {
      setError(err.message);
      setScanning(false);
    }
  }

  async function startCamera() {
    setError("");
    setCameraBlocked(false);
    stopCamera();

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraBlocked(true);
      setError(
        "L'accès à la caméra est bloqué. Autorise la caméra dans les paramètres de ton navigateur ou signe directement sur l'ordinateur du formateur."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch {
      setCameraBlocked(true);
      setError(
        "L'accès à la caméra est bloqué. Autorise la caméra dans les paramètres de ton navigateur ou signe directement sur l'ordinateur du formateur."
      );
    }
  }

  useEffect(() => {
    if (!isMobile) {
      stopCamera();
      return;
    }

    const sessionParam = searchParams.get("session");
    const tokenParam = searchParams.get("token");
    if (sessionParam && tokenParam) {
      processScannedValue(window.location.href);
      return;
    }
    startCamera();
    return () => stopCamera();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMobile]);

  function handleManualSubmit(e) {
    e.preventDefault();
    processScannedValue(manualUrl.trim());
  }

  if (!isMobile) {
    return (
      <DaLayout
        title="SCAN QR CODE"
        subtitle="Le scan de QR code est réservé à l'interface mobile."
      >
        <div
          style={{
            padding: "20px 22px",
            border: "1px solid #2e4352",
            borderRadius: 16,
            background: "#ffffff",
            display: "grid",
            gap: 16,
          }}
        >
          <p style={{ margin: 0, color: "#1e2e3a", lineHeight: 1.5 }}>
            Sur ordinateur, tu peux consulter tes sessions et ton historique de
            présence. Utilise ton téléphone pour scanner le QR code de ta
            session.
          </p>
          <div>
            <button
              type="button"
              className="da-btn"
              onClick={() => navigate("/student")}
            >
              ← Retour à l&apos;accueil
            </button>
          </div>
        </div>
      </DaLayout>
    );
  }

  return (
    <DaLayout
      title="SCAN QR CODE"
      subtitle={
        scanning
          ? "Validation du QR code en cours..."
          : "Place le QR code affiché par le formateur dans le cadre."
      }
      bannerAction={
        <button
          type="button"
          className="da-btn"
          onClick={() => navigate("/student")}
          style={{ whiteSpace: "nowrap" }}
        >
          ← Retour
        </button>
      }
    >
      <div style={{ display: "grid", gap: 24 }}>
        {!cameraBlocked && !scanning && (
          <div>
            <video
              ref={videoRef}
              playsInline
              muted
              style={{
                width: "100%",
                maxWidth: 420,
                borderRadius: 16,
                border: "1px solid #2e4352",
                background: "#1e2e3a",
                display: "block",
              }}
            />
          </div>
        )}

        <form
          onSubmit={handleManualSubmit}
          style={{
            padding: "18px 20px",
            border: "1px solid #2e4352",
            borderRadius: 16,
            background: "#ffffff",
            display: "grid",
            gap: 14,
          }}
        >
          <div>
            <label
              htmlFor="qr-url-input"
              style={{
                display: "block",
                fontSize: "0.9rem",
                marginBottom: 8,
                color: "#1e2e3a",
              }}
            >
              Coller le lien du QR code (repli test / caméra indisponible)
            </label>
            <input
              id="qr-url-input"
              type="text"
              className="da-input"
              placeholder="http://localhost:5173/student/scan?session=...&token=..."
              value={manualUrl}
              onChange={(e) => setManualUrl(e.target.value)}
            />
          </div>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button
              type="submit"
              className="da-btn"
              disabled={scanning || !manualUrl.trim()}
            >
              Valider ce lien
            </button>
            {cameraBlocked && (
              <button
                type="button"
                className="da-btn"
                onClick={startCamera}
              >
                Réessayer la caméra
              </button>
            )}
          </div>
        </form>

        {error && (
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
      </div>
    </DaLayout>
  );
}
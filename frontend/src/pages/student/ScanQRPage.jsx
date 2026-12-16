import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import AppLayout from "../../components/AppLayout";
import Button from "../../components/Button";
import { scanSessionQr } from "../../services/sessionService";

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

  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [error, setError] = useState("");
  const [cameraBlocked, setCameraBlocked] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [manualUrl, setManualUrl] = useState("");

  async function processScannedValue(rawValue) {
    setError("");
    const parsed = parseQrPayload(rawValue);
    if (!parsed) {
      setError(
        "Ce QR code n'est pas valide pour cette application. Rapproche toi de ton formateur."
      );
      return;
    }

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

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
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
    const sessionParam = searchParams.get("session");
    const tokenParam = searchParams.get("token");
    if (sessionParam && tokenParam) {
      processScannedValue(window.location.href);
      return;
    }
    startCamera();
    return () => stopCamera();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleManualSubmit(e) {
    e.preventDefault();
    processScannedValue(manualUrl.trim());
  }

  return (
    <AppLayout>
      <div className="carte">
        <h1>Scanner un QR code</h1>
        <p style={{ marginTop: 6, color: "#4b5563" }}>
          {scanning
            ? "Validation du QR code en cours..."
            : "Place le QR code affiché par le formateur dans le cadre."}
        </p>

        {!cameraBlocked && !scanning && (
          <div style={{ marginTop: 16 }}>
            <video
              ref={videoRef}
              playsInline
              muted
              style={{
                width: "100%",
                maxWidth: 420,
                borderRadius: 8,
                background: "#111827",
              }}
            />
          </div>
        )}

        <form onSubmit={handleManualSubmit} style={{ marginTop: 16 }}>
          <div className="champ">
            <label htmlFor="qr-url-input">
              Coller le lien du QR code (repli test / caméra indisponible)
            </label>
            <input
              id="qr-url-input"
              type="text"
              placeholder="http://localhost:5173/student/scan?session=...&token=..."
              value={manualUrl}
              onChange={(e) => setManualUrl(e.target.value)}
            />
          </div>
          <Button type="submit" disabled={scanning || !manualUrl.trim()}>
            Valider ce lien
          </Button>
        </form>

        {error && (
          <p role="alert" style={{ color: "#dc2626", marginTop: 14 }}>
            {error}
          </p>
        )}

        <div style={{ display: "flex", gap: 10, marginTop: 16, flexWrap: "wrap" }}>
          {cameraBlocked && (
            <Button type="button" onClick={startCamera}>
              Réessayer
            </Button>
          )}
          <Link to="/student">Retour à l&apos;accueil</Link>
        </div>
      </div>
    </AppLayout>
  );
}
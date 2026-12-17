import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import AppLayout from "../../components/AppLayout";
import Button from "../../components/Button";
import SignaturePad from "../../components/SignaturePad";
import {
  getSessionById,
  markStudentAttendance,
} from "../../services/sessionService";

export default function SignSessionPage() {
  const { sessionId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [session, setSession] = useState(location.state?.session ?? null);
  const [signature, setSignature] = useState("");
  const [loading, setLoading] = useState(!location.state?.session);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (session) return;
    let active = true;
    getSessionById(sessionId)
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
  }, [session, sessionId]);

  const isClosed =
    session?.status === "closed" || session?.phase === "finished";
  const isQrExpired = session?.qr?.state === "expired";
  const isAlreadySigned =
    session?.studentStatus === "present" ||
    session?.myStatus === "present" ||
    session?.myStatus === "present_scan" ||
    session?.myStatus === "present_trainer";

  const canSign =
    !loading && !success && !isClosed && !isQrExpired && !isAlreadySigned;

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (!signature) {
      setError("Merci de signer dans le cadre avant de valider ta présence.");
      return;
    }

    setSubmitting(true);
    try {
      const updated = await markStudentAttendance(sessionId, signature);
      setSession(updated);
      setSuccess("Ta présence est enregistrée");
      setTimeout(() => {
        navigate("/student", { replace: true });
      }, 1200);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppLayout>
      <div className="carte">
        <h1>Émargement par signature</h1>

        {loading && <p style={{ marginTop: 10 }}>Chargement de la session...</p>}

        {session && (
          <p style={{ marginTop: 8, color: "#4b5563" }}>
            Cours : <strong>{session.title}</strong> · Promotion :{" "}
            <strong>{session.promotion?.name}</strong>
          </p>
        )}

        {isAlreadySigned && !success && (
          <p style={{ marginTop: 14, color: "#15803d", fontWeight: 600 }}>
            Ta présence est déjà enregistrée pour cette session.
          </p>
        )}

        {isClosed && !success && (
          <p role="alert" style={{ marginTop: 14, color: "#dc2626" }}>
            L&apos;émargement est fermé pour cette session.
          </p>
        )}

        {!isClosed && isQrExpired && !success && (
          <p role="alert" style={{ marginTop: 14, color: "#dc2626" }}>
            Le délai de 15 minutes pour émarger est dépassé. Tu es noté absent pour cette session ; rapproche-toi de ton formateur ou de l&apos;administration.
          </p>
        )}

        {canSign && (
          <form onSubmit={handleSubmit} style={{ marginTop: 18 }}>
            <SignaturePad onChange={setSignature} />

            <div style={{ marginTop: 16 }}>
              <Button type="submit" disabled={submitting || !signature}>
                {submitting ? "Envoi..." : "Valider ma présence"}
              </Button>
            </div>
          </form>
        )}

        {error && (
          <p role="alert" style={{ color: "#dc2626", marginTop: 14 }}>
            {error}
          </p>
        )}

        {success && (
          <p
            role="status"
            style={{ color: "#15803d", fontWeight: 600, marginTop: 14 }}
          >
            {success}
          </p>
        )}

        <div style={{ display: "flex", gap: 14, marginTop: 18, flexWrap: "wrap" }}>
          <Link to="/student/scan">Rescanner le QR code</Link>
          <Link to="/student">Retour à mes sessions</Link>
        </div>
      </div>
    </AppLayout>
  );
}
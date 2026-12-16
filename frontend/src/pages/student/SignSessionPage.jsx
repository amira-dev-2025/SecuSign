import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import AppLayout from "../../components/AppLayout";
import Button from "../../components/Button";
import SignaturePad from "../../components/SignaturePad";
import { useAuth } from "../../context/AuthContext";
import {
  getSessionById,
  markStudentAttendance,
} from "../../services/sessionService";

export default function SignSessionPage() {
  const { sessionId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [session, setSession] = useState(null);
  const [signature, setSignature] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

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
  }, [sessionId]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!signature) {
      setError("Veuillez tracer votre signature avant de valider.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      await markStudentAttendance(sessionId, signature);
      navigate("/student", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const isQrActive = session?.qr?.state === "active";

  return (
    <AppLayout>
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
        <div className="carte">
          <h1>Émargement — {session.title}</h1>
          {session.promotion?.name && (
            <p style={{ marginTop: 6 }}>
              Promotion : <strong>{session.promotion.name}</strong>
            </p>
          )}
          <p style={{ marginTop: 6 }}>
            Étudiant :{" "}
            <strong>
              {user?.firstName} {user?.lastName}
            </strong>
          </p>

          {!isQrActive ? (
            <p role="alert" style={{ color: "#dc2626", marginTop: 16 }}>
              L&apos;émargement n&apos;est pas ouvert pour cette session.
            </p>
          ) : (
            <form onSubmit={handleSubmit} style={{ marginTop: 20 }}>
              <p style={{ marginBottom: 8, fontWeight: 600 }}>
                Signez dans le cadre ci-dessous :
              </p>
              <SignaturePad onChange={setSignature} />

              {error && (
                <p role="alert" style={{ color: "#dc2626", marginTop: 12 }}>
                  {error}
                </p>
              )}

              <div style={{ marginTop: 20 }}>
                <Button type="submit" disabled={submitting || !signature}>
                  {submitting ? "Enregistrement..." : "Valider ma signature"}
                </Button>
              </div>
            </form>
          )}
        </div>
      )}
    </AppLayout>
  );
}
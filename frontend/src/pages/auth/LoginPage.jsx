import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { login as authLogin } from "../../services/authService";

export default function LoginPage() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const result = await authLogin(email.trim(), password);
      const loggedUser = result?.user ?? result;
      const targetPath =
        loggedUser?.role === "trainer" ? "/trainer" : "/student";

      navigate(targetPath, { replace: true });
      setTimeout(() => {
        if (window.location.pathname === "/login") {
          window.location.assign(targetPath);
        }
      }, 100);
    } catch (err) {
      console.error("Erreur connexion :", err);
      if (err?.message === "INVALID_CREDENTIALS") {
        setError("Email ou mot de passe incorrect.");
      } else {
        setError(err?.message || "Connexion impossible.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="da-login-page">
      <div className="da-login-card">
        <span
          className="da-brand da-brand--dark"
          style={{ fontSize: "1.6rem", color: "#2d4352" }}
        >
          <span>
            secu<span className="da-brand__accent">sign</span>
          </span>
        </span>

        <div style={{ textAlign: "center", margin: "14px 0 26px" }}>
          <h1
            style={{
              margin: 0,
              fontFamily: "var(--font-brand)",
              fontSize: "2.15rem",
              fontWeight: 700,
              color: "#385366",
            }}
          >
            Connexion
          </h1>
          <p style={{ margin: "6px 0 0", fontSize: "0.9rem", color: "#3f596b" }}>
            Connecte-toi pour accéder à SecuSign
          </p>
        </div>

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 16 }}>
            <label
              htmlFor="login-email"
              style={{
                display: "block",
                fontSize: "0.75rem",
                fontWeight: 600,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                marginBottom: 8,
                color: "#354f61",
              }}
            >
              Email
            </label>
            <input
              id="login-email"
              type="email"
              className="da-input"
              placeholder="lea.martin@secusign.test"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div style={{ marginBottom: 24 }}>
            <label
              htmlFor="login-password"
              style={{
                display: "block",
                fontSize: "0.75rem",
                fontWeight: 600,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                marginBottom: 8,
                color: "#354f61",
              }}
            >
              Mot de passe
            </label>
            <input
              id="login-password"
              type="password"
              className="da-input"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {error && (
            <p
              role="alert"
              className="da-status--absent"
              style={{ textAlign: "center", marginBottom: 14, fontSize: "0.88rem" }}
            >
              {error}
            </p>
          )}

          <div style={{ display: "flex", justifyContent: "center" }}>
            <button
              type="submit"
              className="da-btn da-btn--dark"
              disabled={submitting}
              style={{
                textTransform: "lowercase",
                letterSpacing: "0.04em",
                fontSize: "0.92rem",
                padding: "10px 36px",
              }}
            >
              {submitting ? "connexion..." : "connexion"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
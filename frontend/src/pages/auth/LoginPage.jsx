import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Button from "../../components/Button";
import { useAuth } from "../../context/AuthContext";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);

  const { signIn } = useAuth();
  const navigate = useNavigate();

  async function envoyer(e) {
    e.preventDefault();
    setErreur("");
    setEnCours(true);

    try {
      const user = await signIn(email, motDePasse);
      navigate(user.role === "trainer" ? "/trainer" : "/student", { replace: true });
    } catch (err) {
      setErreur(err.message);
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div className="page">
      <div className="carte">
        <h1>Connexion</h1>
        <form onSubmit={envoyer}>
          <div className="champ">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="champ">
            <label htmlFor="mdp">Mot de passe</label>
            <input
              id="mdp"
              type="password"
              value={motDePasse}
              onChange={(e) => setMotDePasse(e.target.value)}
              required
            />
          </div>
          {erreur && (
            <p role="alert" style={{ color: "#dc2626", marginBottom: 16 }}>
              {erreur}
            </p>
          )}
          <Button type="submit" disabled={enCours}>
            {enCours ? "Connexion..." : "Se connecter"}
          </Button>
        </form>
      </div>
    </div>
  );
}
import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <div className="page">
      <div className="carte">
        <h1>Page introuvable</h1>
        <Link to="/login">Retour à la connexion</Link>
      </div>
    </div>
  );
}
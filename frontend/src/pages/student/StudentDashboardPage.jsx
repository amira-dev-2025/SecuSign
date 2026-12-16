import { useAuth } from "../../context/AuthContext";
import Button from "../../components/Button";

export default function StudentDashboardPage() {
  const { user, signOut } = useAuth();

  return (
    <div className="page">
      <div className="carte">
        <h1>Accueil étudiant</h1>
        <p>Connecté : {user?.firstName} {user?.lastName}</p>
        <div style={{ marginTop: 16 }}>
          <Button type="button" onClick={signOut}>Se déconnecter</Button>
        </div>
      </div>
    </div>
  );
}
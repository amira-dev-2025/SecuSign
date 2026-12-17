import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Button from "./Button";

const TRAINER_LINKS = [
  { to: "/trainer", label: "Accueil", end: true },
  { to: "/trainer/promotions", label: "Promotions", end: false },
  { to: "/trainer/history", label: "Historique", end: false },
];

const STUDENT_LINKS = [
  { to: "/student", label: "Accueil", end: true },
  { to: "/student/history", label: "Historique", end: false },
];

export default function Navbar({ drawerOpen, onToggleDrawer, onCloseDrawer }) {
  const { user, signOut } = useAuth();

  if (!user) return null;

  const isTrainer = user.role === "trainer";
  const homePath = isTrainer ? "/trainer" : "/student";
  const roleLabel = isTrainer ? "Formateur" : "Étudiant";
  const navLinks = isTrainer ? TRAINER_LINKS : STUDENT_LINKS;

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <div className="topbar-left">
            <button
              type="button"
              className="menu-burger"
              aria-label={drawerOpen ? "Fermer le menu" : "Ouvrir le menu"}
              aria-expanded={drawerOpen}
              onClick={onToggleDrawer}
            >
              ☰
            </button>
            <Link to={homePath} className="brand" onClick={onCloseDrawer}>
              SecuSign
            </Link>
          </div>

          <div className="topbar-right">
            <span className="user-badge">
              {user.firstName} {user.lastName} · <strong>{roleLabel}</strong>
            </span>
            <Button type="button" onClick={signOut}>
              Se déconnecter
            </Button>
          </div>
        </div>
      </header>

      {drawerOpen && (
        <div
          className="drawer-backdrop"
          onClick={onCloseDrawer}
          aria-hidden="true"
        />
      )}

      <aside
        className={`sidebar ${isTrainer ? "sidebar--trainer" : "sidebar--student"} ${
          drawerOpen ? "sidebar--open" : ""
        }`}
        aria-label="Navigation principale"
      >
        <div className="sidebar-header">
          <Link to={homePath} className="brand" onClick={onCloseDrawer}>
            SecuSign
          </Link>
          <div className="sidebar-user">
            {user.firstName} {user.lastName} · <strong>{roleLabel}</strong>
          </div>
        </div>

        <nav className="sidebar-nav">
          {navLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onCloseDrawer}
              className={({ isActive }) =>
                `sidebar-link ${isActive ? "sidebar-link--active" : ""}`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <Button type="button" onClick={signOut}>
            Se déconnecter
          </Button>
        </div>
      </aside>
    </>
  );
}
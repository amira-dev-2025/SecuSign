import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { logout as authLogout } from "../services/authService";

export default function DaLayout({ title, subtitle, bannerAction, children }) {
  const auth = useAuth();
  const navigate = useNavigate();

  const user = auth?.user ?? null;
  const isTrainer = user?.role === "trainer";
  const roleLabel = isTrainer ? "Formateur" : "Étudiant";
  const homePath = isTrainer ? "/trainer" : "/student";
  const historyPath = isTrainer ? "/trainer/history" : "/student/history";

  function handleLogout() {
    authLogout();
    if (typeof auth?.setUser === "function") {
      auth.setUser(null);
    }
    navigate("/login", { replace: true });
    setTimeout(() => {
      if (window.location.pathname !== "/login") {
        window.location.assign("/login");
      }
    }, 100);
  }

  return (
    <div className="da-shell">
      <aside className="da-sidebar">
        <NavLink to={homePath} className="da-sidebar__brand">
          <span className="da-brand" style={{ fontSize: "1.85rem", color: "#ffffff" }}>
            secu<span className="da-brand__accent">sign</span>
          </span>
        </NavLink>

        <div className="da-sidebar__profile">
          <p className="da-sidebar__name">
            {user?.firstName && user?.lastName
              ? `${user.firstName} ${user.lastName}`
              : "Prénom Nom"}
          </p>
          <p className="da-sidebar__role">{roleLabel}</p>
        </div>

        <nav className="da-nav" aria-label="Navigation principale">
          <NavLink
            to={homePath}
            end
            className={({ isActive }) =>
              `da-nav__link ${isActive ? "da-nav__link--active" : ""}`
            }
          >
            Accueil
          </NavLink>

          {isTrainer && (
            <NavLink
              to="/trainer/promotions"
              className={({ isActive }) =>
                `da-nav__link ${isActive ? "da-nav__link--active" : ""}`
              }
            >
              Promotions
            </NavLink>
          )}

          <NavLink
            to={historyPath}
            className={({ isActive }) =>
              `da-nav__link ${isActive ? "da-nav__link--active" : ""}`
            }
          >
            Historique
          </NavLink>
        </nav>

        <button
          type="button"
          onClick={handleLogout}
          className="da-nav__link"
          style={{ marginTop: "auto", paddingTop: 18, opacity: 0.85 }}
        >
          Déconnexion
        </button>
      </aside>

      <div className="da-main-wrap">
        <header className="da-banner">
          <h1 className="da-banner__title">{title}</h1>
          {(subtitle || bannerAction) && (
            <div className="da-banner__subrow">
              {subtitle ? <p className="da-banner__greeting">{subtitle}</p> : <span />}
              {bannerAction}
            </div>
          )}
        </header>

        <main className="da-content">{children}</main>
      </div>
    </div>
  );
}
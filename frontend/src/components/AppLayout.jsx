import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Navbar from "./Navbar";

export default function AppLayout({ children }) {
  const { user } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const isTrainer = user?.role === "trainer";
  const isStudent = user?.role === "student";

  return (
    <div className={`app-shell ${isTrainer ? "app-shell--trainer" : ""}`}>
      <Navbar
        drawerOpen={drawerOpen}
        onToggleDrawer={() => setDrawerOpen((prev) => !prev)}
        onCloseDrawer={() => setDrawerOpen(false)}
      />

      <main className={`page ${isStudent ? "page--student" : ""}`}>
        {children}
      </main>

      {isStudent && (
        <div className="student-mobile-scan-bar">
          <Link to="/student/scan" className="student-scan-cta">
            Scanner un QR code
          </Link>
        </div>
      )}
    </div>
  );
}
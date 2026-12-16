import { Navigate, Route, Routes } from "react-router-dom";
import AppLayout from "./components/AppLayout";
import ProtectedRoute from "./components/ProtectedRoute";
import LoginPage from "./pages/auth/LoginPage";
import TrainerDashboardPage from "./pages/trainer/TrainerDashboardPage";
import TrainerSessionPage from "./pages/trainer/TrainerSessionPage";
import StudentDashboardPage from "./pages/student/StudentDashboardPage";
import SignSessionPage from "./pages/student/SignSessionPage";
import NotFoundPage from "./pages/NotFoundPage";
import ScanQRPage from "./pages/student/ScanQRPage";
import StudentHistoryPage from "./pages/student/StudentHistoryPage";
import "./styles/da.css";

function PlaceholderPage({ title }) {
  return (
    <AppLayout>
      <div className="carte">
        <h1>{title}</h1>
        <p style={{ marginTop: 6, color: "#6b7280" }}>
          Écran en cours de mise en place.
        </p>
      </div>
    </AppLayout>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<LoginPage />} />

      {/* Espace Formateur */}
      <Route
        path="/trainer"
        element={
          <ProtectedRoute allowedRole="trainer">
            <TrainerDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/trainer/promotions"
        element={
          <ProtectedRoute allowedRole="trainer">
            <PlaceholderPage title="Promotions" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/trainer/promotions/:promoId"
        element={
          <ProtectedRoute allowedRole="trainer">
            <PlaceholderPage title="Détail promotion" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/trainer/session/:sessionId"
        element={
          <ProtectedRoute allowedRole="trainer">
            <TrainerSessionPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/trainer/sessions/:id"
        element={
          <ProtectedRoute allowedRole="trainer">
            <TrainerSessionPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/trainer/history"
        element={
          <ProtectedRoute allowedRole="trainer">
            <PlaceholderPage title="Historique des sessions" />
          </ProtectedRoute>
        }
      />

      {/* Espace Étudiant */}
      <Route
        path="/student"
        element={
          <ProtectedRoute allowedRole="student">
            <StudentDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/student/scan"
        element={
          <ProtectedRoute allowedRole="student">
            <PlaceholderPage title="Scanner un QR code" />
          </ProtectedRoute>
        }
      />
      <Route
        path="/student/sign/:sessionId"
        element={
          <ProtectedRoute allowedRole="student">
            <SignSessionPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/sign/:sessionId"
        element={
          <ProtectedRoute allowedRole="student">
            <SignSessionPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/student/history"
        element={
          <ProtectedRoute allowedRole="student">
            <PlaceholderPage title="Historique de présence" />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<NotFoundPage />} />

      <Route
        path="/student/scan"
        element={
          <ProtectedRoute allowedRole="student">
            <ScanQRPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/student/history"
        element={
          <ProtectedRoute allowedRole="student">
            <StudentHistoryPage />
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}
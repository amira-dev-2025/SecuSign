import { Routes, Route } from "react-router-dom";
import Login from "./pages/Login";
import Sessions from "./pages/Sessions";
import SessionLive from "./pages/SessionLive";
import Sign from "./pages/Sign";

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/sessions" element={<Sessions />} />
      <Route path="/sessions/:id" element={<SessionLive />} />
      <Route path="/sign/:id" element={<Sign />} />
    </Routes>
  );
}
import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import "./index.css";
import { AuthProvider, isStaff, useAuth } from "./auth";
import { Shell } from "./Shell";
import { ToastHost, Spinner } from "./ui";
import Login from "./pages/Login";
import Assistant from "./pages/Assistant";
import Review from "./pages/Review";
import Procedures from "./pages/Procedures";
import Library from "./pages/Library";
import { Inbox, SubmissionPage } from "./pages/Inbox";
import Archive from "./pages/Archive";
import Team from "./pages/Team";

function Guard({ staff, manager, children }: { staff?: boolean; manager?: boolean; children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" replace />;
  if (staff && !isStaff(user)) return <Navigate to="/" replace />;
  if (manager && user.role !== "manager") return <Navigate to="/" replace />;
  return <>{children}</>;
}
function Home() { const { user } = useAuth(); return <Navigate to={isStaff(user) ? "/inbox" : "/assistant"} replace />; }

createRoot(document.getElementById("root")!).render(
  <BrowserRouter><AuthProvider><ToastHost>
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<Guard><Shell /></Guard>}>
        <Route path="/" element={<Home />} />
        <Route path="/assistant" element={<Assistant />} />
        <Route path="/assistant/:vid" element={<Review />} />
        <Route path="/procedures" element={<Procedures />} />
        <Route path="/library" element={<Library />} />
        <Route path="/inbox" element={<Guard staff><Inbox /></Guard>} />
        <Route path="/inbox/:sid" element={<Guard staff><SubmissionPage /></Guard>} />
        <Route path="/submissions/:sid" element={<SubmissionPage />} />
        <Route path="/archive" element={<Guard staff><Archive /></Guard>} />
        <Route path="/team" element={<Guard manager><Team /></Guard>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  </ToastHost></AuthProvider></BrowserRouter>
);

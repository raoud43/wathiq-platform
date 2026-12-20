import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import "./index.css";
import { AuthProvider, isStaff, useAuth } from "./auth";
import { Shell } from "./Shell";
import { Spinner, ToastHost } from "./lib";
import Login from "./pages/Login";
import { Dashboard, Mine, Library, Activity, Settings, Profile } from "./pages/Amb";
import Studio from "./pages/Studio";
import { Overview, Inbox, Detail, Archive, Team } from "./pages/Staff";

function Guard({ staff, manager, children }: { staff?: boolean; manager?: boolean; children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" replace />;
  if (staff && !isStaff(user)) return <Navigate to="/" replace />;
  if (manager && user.role !== "manager") return <Navigate to="/" replace />;
  return <>{children}</>;
}
function Home() { const { user } = useAuth(); return <Navigate to={isStaff(user) ? "/overview" : "/dashboard"} replace />; }
function Page({ children }: { children: React.ReactNode }) { return <main className="wrap" id="app">{children}</main>; }

createRoot(document.getElementById("root")!).render(
  <BrowserRouter><AuthProvider><ToastHost>
    <Page><Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<Guard><Shell /></Guard>}>
        <Route path="/" element={<Home />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/assistant" element={<Studio />} />
        <Route path="/assistant/:vid" element={<Studio />} />
        <Route path="/procedures" element={<Mine />} />
        <Route path="/library" element={<Library />} />
        <Route path="/activity" element={<Activity />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/overview" element={<Guard staff><Overview /></Guard>} />
        <Route path="/inbox" element={<Guard staff><Inbox /></Guard>} />
        <Route path="/inbox/:sid" element={<Guard staff><Detail /></Guard>} />
        <Route path="/archive" element={<Guard staff><Archive /></Guard>} />
        <Route path="/team" element={<Guard manager><Team /></Guard>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes></Page>
  </ToastHost></AuthProvider></BrowserRouter>
);

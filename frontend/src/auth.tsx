import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { api, getToken, setToken } from "./api";

export type User = { id: number; name: string; email: string; role: "ambassador" | "specialist" | "manager"; dept: string };
const Ctx = createContext<{ user: User | null; loading: boolean; login: (t: string, u: User) => void; logout: () => void }>(null as any);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(!!getToken());
  useEffect(() => { if (getToken()) api("/me").then(setUser).catch(() => setToken("")).finally(() => setLoading(false)); }, []);
  return <Ctx.Provider value={{ user, loading, login: (t, u) => { setToken(t); setUser(u); }, logout: () => { setToken(""); setUser(null); } }}>{children}</Ctx.Provider>;
}
export const isStaff = (u: User | null) => !!u && (u.role === "specialist" || u.role === "manager");

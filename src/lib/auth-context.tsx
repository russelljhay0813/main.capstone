import { createContext, useContext, useState, type ReactNode } from "react";

export type UserRole = "student" | "faculty" | "finance" | "admin" | "registrar";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  studentId?: string;
  username?: string;
  status?: string;
  semester?: string;
  academicYear?: string;
  requiresPasswordChange?: boolean;
}

interface AuthContextType {
  user: User | null;
  loginAs: (user: User) => void;
  logout: () => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);
const USER_STORAGE_KEY = "bwest:user";
const ROLE_STORAGE_KEY = "bwest:role";

function getStoredUser(): User | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(USER_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

function persistUser(user: User | null) {
  if (typeof window === "undefined") return;
  if (user) {
    window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    window.localStorage.setItem(ROLE_STORAGE_KEY, user.role);
  } else {
    window.localStorage.removeItem(USER_STORAGE_KEY);
    window.localStorage.removeItem(ROLE_STORAGE_KEY);
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => getStoredUser());

  const loginAs = (u: User) => {
    persistUser(u);
    setUser(u);
  };

  const logout = () => {
    persistUser(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loginAs, logout, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

import React, { createContext, useContext, useEffect, useState } from 'react';
import { LogIn, LogOut, Loader2 } from 'lucide-react';

export interface AppUser {
  uid: string;
  email: string;
  displayName: string;
}

interface AuthContextType {
  user: AppUser | null;
  loading: boolean;
  signIn: () => Promise<void>;
  logOut: () => Promise<void>;
}

const STORAGE_KEY = 'pcforge.user';

const DEFAULT_USER: AppUser = {
  uid: 'local-test-user',
  email: 'test@pcforge.com',
  displayName: 'PC Forge Tester',
};

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  signIn: async () => {},
  logOut: async () => {},
});

export const useAuth = () => useContext(AuthContext);

function loadStoredUser(): AppUser | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AppUser>;
    if (!parsed?.uid || !parsed.email || !parsed.displayName) return null;
    return parsed as AppUser;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Auto-login a local mock user (preserves the existing UX while Firebase Auth is removed).
    const stored = loadStoredUser() ?? DEFAULT_USER;
    setUser(stored);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
    }
    setLoading(false);
  }, []);

  const signIn = async () => {
    const next = loadStoredUser() ?? DEFAULT_USER;
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    }
    setUser(next);
  };

  const logOut = async () => {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(STORAGE_KEY);
    }
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, signIn, logOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { user, loading, signIn } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100 font-sans">
        <div className="bg-white p-8 rounded-xl border border-gray-200 shadow-sm max-w-sm w-full text-center">
          <div className="mb-6 flex justify-center text-blue-600 font-extrabold text-[24px] tracking-tight">
            PC FORGE
          </div>
          <h1 className="text-lg font-bold text-gray-900 mb-1">Welcome Back</h1>
          <p className="text-sm text-gray-500 mb-8">Sign in to access your inventory</p>
          <button
            onClick={signIn}
            className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm py-2.5 px-4 rounded-lg transition-colors"
          >
            <LogIn className="w-4 h-4" />
            Continue as Tester
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

export { LogOut };

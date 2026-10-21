import React, { createContext, useContext, useState, useCallback } from 'react';
import type { User, UserRole } from '@adaptive-history/shared-types';
import { authApi } from '../api/curriculumApi';
import {
  AUTH_USER_STORAGE_KEY,
  getStoredToken,
  setStoredToken,
} from '../api/httpClient';

const DEFAULT_TEACHER_USER: User = {
  id: '22222222-2222-2222-2222-222222222222',
  username: 'giaovien1',
  email: 'giaovien1@ptit.edu.vn',
  full_name: 'Trần Thu Hà',
  role: 'TEACHER',
  is_active: true,
};

function getStoredUser(): User {
  try {
    const raw = localStorage.getItem(AUTH_USER_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as User;
      if (parsed && parsed.role) {
        return parsed;
      }
    }
  } catch {
    // ignore invalid storage
  }
  return DEFAULT_TEACHER_USER;
}

interface AuthContextValue {
  user: User;
  token: string | null;
  isTeacher: boolean;
  login: (username: string, password: string) => Promise<void>;
  updateSession: (params: { token?: string | null; role?: UserRole; fullName?: string }) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User>(() => getStoredUser());
  const [token, setTokenState] = useState<string | null>(() => getStoredToken());

  const saveUser = useCallback((nextUser: User) => {
    setUser(nextUser);
    try {
      localStorage.setItem(AUTH_USER_STORAGE_KEY, JSON.stringify(nextUser));
    } catch {
      // ignore storage errors
    }
  }, []);

  const login = useCallback(
    async (username: string, password: string) => {
      const res = await authApi.login({ username, password });
      setStoredToken(res.access_token);
      setTokenState(res.access_token);
      saveUser(res.user);
    },
    [saveUser]
  );

  const updateSession = useCallback(
    (params: { token?: string | null; role?: UserRole; fullName?: string }) => {
      if (params.token !== undefined) {
        const clean = params.token?.trim() || null;
        setStoredToken(clean);
        setTokenState(clean);
      }
      if (params.role || params.fullName) {
        saveUser({
          ...user,
          role: params.role ?? user.role,
          full_name: params.fullName ?? user.full_name,
        });
      }
    },
    [saveUser, user]
  );

  const logout = useCallback(() => {
    setStoredToken(null);
    setTokenState(null);
    saveUser(DEFAULT_TEACHER_USER);
  }, [saveUser]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isTeacher: user.role === 'TEACHER',
        login,
        updateSession,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // A tab-scoped token lets different tabs sign in to different accounts.
  const [token, setToken] = useState(() => sessionStorage.getItem('connectup_token') || null);
  const [loading, setLoading] = useState(true);
  const [unreadCounts, setUnreadCounts] = useState({ notifications: 0, messages: 0 });

  // Initial authentication verification against backend
  const refreshUser = useCallback(async () => {
    const savedToken = sessionStorage.getItem('connectup_token');
    if (!savedToken) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      const res = await api.getMe();
      if (res.success && res.user) {
        setUser(res.user);
        if (res.counts) {
          setUnreadCounts({
            notifications: res.counts.unreadNotifications || 0,
            messages: res.counts.unreadMessages || 0,
          });
        }
      } else {
        logout();
      }
    } catch (err) {
      console.warn('Session expired or invalid, logging out:', err.message);
      logout();
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (identifier, password) => {
    const res = await api.login({ identifier, password });
    if (res.success && res.token) {
      sessionStorage.setItem('connectup_token', res.token);
      setToken(res.token);
      setUser(res.user);
      return res.user;
    }
    throw new Error(res.error || 'Login failed');
  };

  const signup = async (userData) => {
    const res = await api.signup(userData);
    if (res.success && res.token) {
      sessionStorage.setItem('connectup_token', res.token);
      setToken(res.token);
      setUser(res.user);
      return res.user;
    }
    throw new Error(res.error || 'Signup failed');
  };

  const logout = () => {
    try {
      api.logout().catch(() => {});
    } catch (e) {}
    sessionStorage.removeItem('connectup_token');
    setToken(null);
    setUser(null);
    setUnreadCounts({ notifications: 0, messages: 0 });
  };

  const updateUser = (updatedUser) => {
    setUser((prev) => ({ ...prev, ...updatedUser }));
  };

  const setNotificationsCount = (count) => {
    setUnreadCounts((prev) => ({ ...prev, notifications: Math.max(0, count) }));
  };

  const setMessagesCount = (count) => {
    setUnreadCounts((prev) => ({ ...prev, messages: Math.max(0, count) }));
  };

  const incrementNotifications = () => {
    setUnreadCounts((prev) => ({ ...prev, notifications: prev.notifications + 1 }));
  };

  const incrementMessages = () => {
    setUnreadCounts((prev) => ({ ...prev, messages: prev.messages + 1 }));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        unreadCounts,
        login,
        signup,
        logout,
        updateUser,
        refreshUser,
        setNotificationsCount,
        setMessagesCount,
        incrementNotifications,
        incrementMessages,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

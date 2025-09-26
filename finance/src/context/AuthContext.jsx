import React, { createContext, useContext, useEffect, useState } from 'react';
import { login as apiLogin, signup as apiSignup } from '../services/api';

const AuthContext = createContext(null);

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [lastSignupMessage, setLastSignupMessage] = useState('');

  useEffect(() => {
    const t = localStorage.getItem('auth_token');
    const u = localStorage.getItem('auth_user');
    if (t && u) {
      setToken(t);
      try { setUser(JSON.parse(u)); } catch { setUser(null); }
    }
    setLoading(false);
  }, []);

  const doLogin = async (email, password) => {
    const { token, user } = await apiLogin({ email, password });
    localStorage.setItem('auth_token', token);
    localStorage.setItem('auth_user', JSON.stringify(user));
    setUser(user);
    setToken(token);
  };

  const doSignup = async (name, email, password) => {
    const res = await apiSignup({ name, email, password });
    // Backend now requires email verification and returns a message
    setLastSignupMessage(res?.message || 'Signup successful. Please verify your email.');
    return res;
  };

  const logout = () => {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');
    setUser(null);
    setToken(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login: doLogin, signup: doSignup, logout, lastSignupMessage }}>
      {children}
    </AuthContext.Provider>
  );
};








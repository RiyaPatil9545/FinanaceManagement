import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

const Login = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate('/app');
    } catch (e) {
      setError(e?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const { isDark, toggleTheme } = useTheme();

  return (
    <>
    <header className="w-full border-b border-gray-200 dark:border-gray-800 bg-white/70 dark:bg-gray-900/70 backdrop-blur sticky top-0 z-40">
      <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-end">
        <button onClick={toggleTheme} className="px-3 py-2 rounded-lg bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200">
          {isDark ? '☀️' : '🌙'}
        </button>
      </div>
    </header>
    <div className="max-w-md mx-auto mt-12 card p-6">
      <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">Login</h2>
      {error && <div className="mb-3 text-red-600 text-sm">{error}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm text-gray-600 dark:text-gray-300 mb-1">Email</label>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3 py-2 rounded-lg border dark:border-gray-600 bg-white dark:bg-gray-700" required />
        </div>
        <div>
          <label className="block text-sm text-gray-600 dark:text-gray-300 mb-1">Password</label>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full px-3 py-2 rounded-lg border dark:border-gray-600 bg-white dark:bg-gray-700" required />
        </div>
        <button type="submit" className="btn-primary w-full" disabled={loading}>{loading ? 'Signing in...' : 'Sign in'}</button>
      </form>
      <div className="mt-4 flex justify-between text-sm text-gray-600 dark:text-gray-300">
        <Link to="/" className="text-primary-500">← Back to Home</Link>
        <span>No account? <Link to="/signup" className="text-primary-500">Create one</Link></span>
      </div>
    </div>
    </>
  );
};

export default Login;



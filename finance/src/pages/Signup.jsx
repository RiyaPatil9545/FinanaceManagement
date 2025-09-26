import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

const Signup = () => {
  const { signup, lastSignupMessage } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState('');

  const PASSWORD_RE = /^(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>\/?`~]).{8,}$/;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      // Client-side validation
      if (!PASSWORD_RE.test(password)) {
        setError('Password must be at least 8 characters and include one uppercase letter, one digit, and one special character');
        setLoading(false);
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match');
        setLoading(false);
        return;
      }
      await signup(name, email, password);
      setSuccess(lastSignupMessage || 'Signup successful. Please verify your email to continue.');
    } catch (e) {
      setError(e?.message || 'Signup failed');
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
      <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">Create account</h2>
      {error && <div className="mb-3 text-red-600 text-sm">{error}</div>}
      {success && <div className="mb-3 text-green-600 text-sm">{success}</div>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm text-gray-600 dark:text-gray-300 mb-1">Full name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 rounded-lg border dark:border-gray-600 bg-white dark:bg-gray-700" required />
        </div>
        <div>
          <label className="block text-sm text-gray-600 dark:text-gray-300 mb-1">Email</label>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3 py-2 rounded-lg border dark:border-gray-600 bg-white dark:bg-gray-700" required />
        </div>
        <div>
          <label className="block text-sm text-gray-600 dark:text-gray-300 mb-1">Password</label>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full px-3 py-2 rounded-lg border dark:border-gray-600 bg-white dark:bg-gray-700" required />
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">At least 8 chars, with 1 uppercase, 1 digit, and 1 special character.</p>
        </div>
        <div>
          <label className="block text-sm text-gray-600 dark:text-gray-300 mb-1">Confirm Password</label>
          <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="w-full px-3 py-2 rounded-lg border dark:border-gray-600 bg-white dark:bg-gray-700" required />
        </div>
        <button type="submit" className="btn-primary w-full" disabled={loading}>{loading ? 'Creating...' : 'Create account'}</button>
      </form>
      <div className="mt-4 flex justify-between text-sm text-gray-600 dark:text-gray-300">
        <Link to="/" className="text-primary-500">← Back to Home</Link>
        <span>Already have an account? <Link to="/login" className="text-primary-500">Login</Link></span>
      </div>
    </div>
    </>
  );
};

export default Signup;



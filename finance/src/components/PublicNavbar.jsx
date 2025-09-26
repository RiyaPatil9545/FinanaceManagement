import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';

const PublicNavbar = () => {
  const { isDark, toggleTheme } = useTheme();
  const location = useLocation();

  const linkClass = (path) => `px-3 py-2 rounded-lg text-base font-semibold ${
    location.pathname === path
      ? 'bg-gray-200 dark:bg-gray-700 text-gray-900 dark:text-white'
      : 'text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700'
  }`;

  return (
    <header className="w-full border-b border-gray-200 dark:border-gray-800 bg-white/70 dark:bg-gray-900/70 backdrop-blur sticky top-0 z-40">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded-lg bg-primary-500 text-white flex items-center justify-center font-bold text-lg">F</div>
          <span className="text-3xl font-bold text-gray-900 dark:text-white">FinTrack</span>
        </Link>

        <nav className="flex items-center space-x-3">
          <Link to="/login" className={linkClass('/login')}>Login</Link>
          <Link to="/signup" className={linkClass('/signup')}>Sign up</Link>
          <button onClick={toggleTheme} title="Toggle theme" className="ml-2 px-3 py-2 rounded-lg bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-100 text-base">
            {isDark ? '☀️' : '🌙'}
          </button>
        </nav>
      </div>
    </header>
  );
};

export default PublicNavbar;



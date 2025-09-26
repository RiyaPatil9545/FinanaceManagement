import React from 'react';
import { useTheme } from '../context/ThemeContext';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';

const Topbar = ({ title, onMenuClick }) => {
  const { isDark, toggleTheme } = useTheme();
  const { user, logout } = useAuth();

  return (
    <motion.div
      initial={{ y: -50 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.3 }}
      className="bg-white dark:bg-gray-800 shadow-sm border-b border-gray-200 dark:border-gray-700 px-4 lg:px-6 py-4 flex justify-between items-center"
    >
      <div className="flex items-center space-x-4">
        <button
          onClick={onMenuClick}
          className="lg:hidden p-2 rounded-lg bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors duration-200"
        >
          ☰
        </button>
        <h2 className="text-xl lg:text-2xl font-semibold text-gray-800 dark:text-white">
          {title}
        </h2>
      </div>
      
      <div className="flex items-center space-x-4">
        <button
          onClick={toggleTheme}
          className="p-2 rounded-lg bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors duration-200"
        >
          {isDark ? '☀️' : '🌙'}
        </button>
        
        {user && (
          <div className="hidden sm:flex items-center space-x-3">
            <div className="w-8 h-8 bg-primary-500 rounded-full flex items-center justify-center">
              <span className="text-white font-semibold text-sm">{(user.name || user.email || 'U')[0].toUpperCase()}</span>
            </div>
            <span className="text-gray-700 dark:text-gray-300 font-medium">{user.name || user.email}</span>
            <button onClick={logout} className="btn-secondary py-1 px-3">Logout</button>
          </div>
        )}
      </div>
    </motion.div>
  );
};

export default Topbar;

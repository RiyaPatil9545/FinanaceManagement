import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import PublicNavbar from '../components/PublicNavbar';

const Feature = ({ emoji, title, desc }) => (
  <motion.div initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.3 }} className="card p-6">
    <div className="text-3xl mb-3">{emoji}</div>
    <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-1">{title}</h3>
    <p className="text-base text-gray-600 dark:text-gray-300">{desc}</p>
  </motion.div>
);

const Home = () => {
  return (
    <div>
      <PublicNavbar />
      {/* Hero */}
      <section className="pt-16 pb-10 text-center px-4">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-gray-900 dark:text-white">
            FinTrack — Master Your Money with Confidence
          </h1>
          <p className="mt-4 text-gray-600 dark:text-gray-300 max-w-2xl mx-auto text-lg">
            Budgets, transactions, and beautiful reports — all in one secure dashboard. 
          </p>
          <div className="mt-8 flex items-center justify-center gap-4">
            <Link to="/signup" className="btn-primary">Get Started</Link>
            <Link to="/login" className="btn-secondary">I have an account</Link>
          </div>
        </motion.div>
      </section>

      {/* Highlights */}
      <section className="px-4 pb-16 max-w-6xl mx-auto grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <Feature emoji="📊" title="Real‑time Insights" desc="Track income, expenses, and net worth with interactive charts." />
        <Feature emoji="💡" title="Smart Budgets" desc="Set monthly budgets per category and monitor progress instantly." />
        <Feature emoji="🔒" title="Secure Access" desc="Your data stays private with JWT authentication and MongoDB." />
      </section>

      {/* CTA banner */}
      <section className="px-4 pb-16">
        <div className="card p-8 text-center bg-gradient-to-br from-primary-500/10 to-transparent">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Ready to take control?</h2>
          <p className="mt-2 text-gray-600 dark:text-gray-300">Create an account and start managing your finances in minutes.</p>
          <div className="mt-6">
            <Link to="/signup" className="btn-primary">Create free account</Link>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Home;



import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts';
import { getTransactions, getBudgets, sendAlertEmail } from '../services/api';

const Dashboard = () => {
  const [transactions, setTransactions] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [transactionsData, budgetsData] = await Promise.all([
        getTransactions(),
        getBudgets()
      ]);
      setTransactions(transactionsData);
      setBudgets(budgetsData);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  // Filter transactions by selected month (YYYY-MM)
  const monthTxns = useMemo(() => (
    transactions.filter(txn => typeof txn.date === 'string' && txn.date.startsWith(selectedMonth))
  ), [transactions, selectedMonth]);

  // Summary data for selected month
  const totalIncome = monthTxns
    .filter(t => t.type === 'income')
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const totalExpenses = monthTxns
    .filter(t => t.type === 'expense')
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const netWorth = totalIncome - totalExpenses;
  const savings = netWorth;

  // Alerts
  const overBudgetCategories = useMemo(() => {
    const spendByCat = monthTxns
      .filter(t => t.type === 'expense')
      .reduce((acc, t) => {
        acc[t.category] = (acc[t.category] || 0) + Number(t.amount || 0);
        return acc;
      }, {});
    return budgets
      .filter(b => b.category !== 'Savings')
      .filter(b => (spendByCat[b.category] || 0) > Number(b.limit || 0))
      .map(b => ({
        category: b.category,
        limit: Number(b.limit || 0),
        spent: Number(spendByCat[b.category] || 0),
        remaining: Number(b.limit || 0) - Number(spendByCat[b.category] || 0)
      }));
  }, [budgets, monthTxns]);

  const isOverspentMonth = totalExpenses > totalIncome;

  // Gmail alert: only when monthly expenses exceed income. Throttle to once per month.
  useEffect(() => {
    if (!isOverspentMonth) return;
    const key = `overspend_alert_${selectedMonth}`;
    if (localStorage.getItem(key) === '1') return;
    // Fire-and-forget; backend requires SMTP env configured
    sendAlertEmail({
      subject: 'FinTrack Alert: Expenses exceed Income',
      message: `Your expenses (₹${totalExpenses.toLocaleString()}) exceed your income (₹${totalIncome.toLocaleString()}) for ${selectedMonth}.`
    })
      .then(() => {
        try { localStorage.setItem(key, '1'); } catch {}
      })
      .catch(() => {});
  }, [isOverspentMonth, selectedMonth, totalExpenses, totalIncome]);

  // Expense by category for selected month (pie)
  const expenseByCategory = monthTxns
    .filter(t => t.type === 'expense')
    .reduce((acc, t) => {
      const key = t.category || 'Uncategorized';
      acc[key] = (acc[key] || 0) + Number(t.amount || 0);
      return acc;
    }, {});

  const pieData = Object.entries(expenseByCategory).map(([category, amount]) => ({
    name: category,
    value: amount
  }));

  // Income vs Expense by month (last 6 months)
  const monthlyBuckets = useMemo(() => {
    const map = new Map();
    transactions.forEach(t => {
      if (!t.date) return;
      const ym = t.date.slice(0, 7);
      if (!map.has(ym)) map.set(ym, { month: ym, income: 0, expenses: 0 });
      const rec = map.get(ym);
      if (t.type === 'income') rec.income += Number(t.amount || 0);
      else if (t.type === 'expense') rec.expenses += Number(t.amount || 0);
    });
    // sort by month and take last 6
    return Array.from(map.values())
      .sort((a, b) => a.month.localeCompare(b.month))
      .slice(-6);
  }, [transactions]);

  const monthlyData = monthlyBuckets.map(b => ({
    month: b.month,
    income: b.income,
    expenses: b.expenses,
  }));

  // Net worth trend as cumulative income-expense over time (last 6 months)
  const netWorthData = useMemo(() => {
    let cumulative = 0;
    return monthlyBuckets.map(b => {
      cumulative += (b.income - b.expenses);
      return { month: b.month, netWorth: cumulative };
    });
  }, [monthlyBuckets]);

  const COLORS = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899'];

  const SummaryCard = ({ title, value, icon, color }) => (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-lg border border-gray-200 dark:border-gray-700"
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-gray-600 dark:text-gray-400 text-sm font-medium">{title}</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white mt-2">
            ₹{value.toLocaleString()}
          </p>
        </div>
        <div className={`w-12 h-12 rounded-lg ${color} flex items-center justify-center`}>
          <span className="text-2xl">{icon}</span>
        </div>
      </div>
    </motion.div>
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Alerts Banner */}
      {(isOverspentMonth || overBudgetCategories.length > 0) && (
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="card p-4 border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-900/20">
          {isOverspentMonth && (
            <div className="text-red-700 dark:text-red-300 font-semibold mb-2">Alert: Your expenses this month exceed your income.</div>
          )}
          {overBudgetCategories.length > 0 && (
            <div className="text-red-700 dark:text-red-300">
              Over-budget categories:
              <ul className="list-disc pl-6 mt-1">
                {overBudgetCategories.map(c => (
                  <li key={c.category}>{c.category}: Spent ₹{c.spent.toLocaleString()} of ₹{c.limit.toLocaleString()} (Remaining ₹{c.remaining.toLocaleString()})</li>
                ))}
              </ul>
            </div>
          )}
        </motion.div>
      )}
      {/* Month Selector */}
      <div className="flex items-center justify-end">
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow border border-gray-200 dark:border-gray-700 px-3 py-2">
          <label className="mr-2 text-sm text-gray-600 dark:text-gray-300">Month</label>
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="bg-transparent outline-none"
          />
        </div>
      </div>
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <SummaryCard
          title="Total Income"
          value={totalIncome}
          icon="💰"
          color="bg-green-100 text-green-600"
        />
        <SummaryCard
          title="Total Expenses"
          value={totalExpenses}
          icon="💸"
          color="bg-red-100 text-red-600"
        />
        <SummaryCard
          title="Net Worth"
          value={netWorth}
          icon="📈"
          color="bg-blue-100 text-blue-600"
        />
        <SummaryCard
          title="Savings"
          value={savings}
          icon="🏦"
          color="bg-purple-100 text-purple-600"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Expense by Category Pie Chart */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.3, delay: 0.1 }}
          className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-lg border border-gray-200 dark:border-gray-700"
        >
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            Expenses by Category
          </h3>
          {pieData.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => [`₹${Number(v).toLocaleString()}`, 'Amount']} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[300px] flex items-center justify-center text-sm text-gray-500 dark:text-gray-400">No expenses this month</div>
          )}
        </motion.div>

        {/* Income vs Expenses Bar Chart */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.3, delay: 0.2 }}
          className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-lg border border-gray-200 dark:border-gray-700"
        >
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            Income vs Expenses
          </h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={monthlyData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="income" fill="#10b981" />
              <Bar dataKey="expenses" fill="#ef4444" />
            </BarChart>
          </ResponsiveContainer>
        </motion.div>
      </div>

      {/* Net Worth Trend */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.3 }}
        className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-lg border border-gray-200 dark:border-gray-700"
      >
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
          Net Worth Trend
        </h3>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={netWorthData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="month" />
            <YAxis />
            <Tooltip />
            <Line type="monotone" dataKey="netWorth" stroke="#3b82f6" strokeWidth={2} />
          </LineChart>
        </ResponsiveContainer>
      </motion.div>
    </div>
  );
};

export default Dashboard;



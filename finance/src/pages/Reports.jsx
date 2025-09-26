import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { getTransactions, getBudgets, sendAlertEmail } from '../services/api';

const Reports = () => {
  const [transactions, setTransactions] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedMonth, setSelectedMonth] = useState(() => new Date().toISOString().slice(0, 7)); // YYYY-MM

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

  // Filter transactions by selected month
  const monthlyTransactions = useMemo(() => (
    transactions.filter(transaction => typeof transaction.date === 'string' && transaction.date.startsWith(selectedMonth))
  ), [transactions, selectedMonth]);

  // Calculate monthly summary
  const monthlyIncome = monthlyTransactions
    .filter(t => t.type === 'income')
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const monthlyExpenses = monthlyTransactions
    .filter(t => t.type === 'expense')
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const monthlySavings = monthlyIncome - monthlyExpenses;

  // Normalize category helper
  const normCat = (v) => (v || '').toString().trim().toLowerCase();

  // Category-wise spending data (normalized keys)
  const categorySpending = monthlyTransactions
    .filter(t => t.type === 'expense')
    .reduce((acc, t) => {
      const key = normCat(t.category);
      acc[key] = (acc[key] || 0) + Number(t.amount || 0);
      return acc;
    }, {});

  const categoryData = Object.entries(categorySpending).map(([category, amount]) => ({ category, amount }));

  // Budget vs Actual spending (ensure numeric values)
  const budgetComparison = budgets
    .filter(b => b.category !== 'Savings')
    .map(budget => {
      const limit = Number(budget.limit || 0);
      const spentFromBudget = Number(budget.spent || 0);
      const spentFromTx = Number(categorySpending[normCat(budget.category)] || 0);
      // Prefer the explicit 'spent' value entered on the Budgets page when present; else use monthly transactions
      const actualSpent = spentFromBudget > 0 ? spentFromBudget : spentFromTx;
      const remaining = limit - actualSpent; // can be negative when over
      const remainingDisplay = Math.max(0, remaining);
      return {
        category: budget.category,
        budget: limit,
        actual: actualSpent,
        difference: remaining, // used for status (can be negative)
        remainingDisplay,
      };
    });

  // Over-budget categories for the current month
  const overBudgetCategories = budgetComparison.filter(b => b.actual > b.budget);

  // Send Gmail alert once per month if any category is over budget (for selected month)
  useEffect(() => {
    if (overBudgetCategories.length === 0) return;
    const key = `overbudget_alert_${selectedMonth}`;
    if (localStorage.getItem(key) === '1') return;
    const msg = overBudgetCategories
      .map(c => `${c.category}: Spent ₹${c.actual.toLocaleString()} / Limit ₹${c.budget.toLocaleString()}`)
      .join(', ');
    sendAlertEmail({
      subject: 'FinTrack Alert: Over-Budget Categories',
      message: `You have exceeded your set budget in the following categories for ${selectedMonth}: ${msg}`,
    })
      .then(() => { try { localStorage.setItem(key, '1'); } catch {} })
      .catch((err) => { console.error('Over-budget email failed:', err); });
  }, [overBudgetCategories.length, selectedMonth]);

  const COLORS = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16'];

  // Removed financial health scoring (was used only for comprehensive export)

  const escapeCSV = (v) => {
    if (v === null || v === undefined) return '';
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };

  // Removed Export Report CSV

  const exportTransactionsCSV = () => {
    const rows = [];
    const reportDate = new Date().toLocaleDateString('en-IN');
    
    // Header
    rows.push(['FinTrack - Transaction Details']);
    rows.push([`Generated on: ${reportDate}`]);
    rows.push([`Report Period: ${selectedMonth}`]);
    rows.push([`Total Transactions: ${monthlyTransactions.length}`]);
    rows.push([]);
    
    // Summary
    rows.push(['=== TRANSACTION SUMMARY ===']);
    rows.push(['Type', 'Count', 'Total Amount (₹)']);
    const incomeTxns = monthlyTransactions.filter(t => t.type === 'income');
    const expenseTxns = monthlyTransactions.filter(t => t.type === 'expense');
    const incomeTotal = incomeTxns.reduce((sum, t) => sum + Number(t.amount || 0), 0);
    const expenseTotal = expenseTxns.reduce((sum, t) => sum + Number(t.amount || 0), 0);
    
    rows.push(['Income', incomeTxns.length, incomeTotal.toLocaleString()]);
    rows.push(['Expense', expenseTxns.length, expenseTotal.toLocaleString()]);
    rows.push(['Net', monthlyTransactions.length, (incomeTotal - expenseTotal).toLocaleString()]);
    rows.push([]);
    
    // Detailed transactions
    rows.push(['=== DETAILED TRANSACTIONS ===']);
    rows.push(['Date', 'Type', 'Category', 'Amount (₹)', 'Description']);
    
    // Sort transactions by date (newest first)
    const sortedTransactions = [...monthlyTransactions].sort((a, b) => 
      new Date(b.date || '') - new Date(a.date || '')
    );
    
    for (const t of sortedTransactions) {
      rows.push([
        t.date || '',
        t.type || '',
        escapeCSV(t.category || 'Uncategorized'),
        Number(t.amount || 0).toLocaleString(),
        escapeCSV(t.description || '')
      ]);
    }
    
    const csv = rows.map(r => r.map(escapeCSV).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `FinTrack-Transactions-${selectedMonth}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  // Removed Export Comprehensive CSV

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
          Reports
        </h2>
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow border border-gray-200 dark:border-gray-700 px-3 py-2">
          <label className="mr-2 text-sm text-gray-600 dark:text-gray-300">Month</label>
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="bg-transparent outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-3">
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={exportTransactionsCSV}
            className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-lg font-medium transition-colors duration-200"
          >
            💳 Export Transactions CSV
          </motion.button>
        </div>
      </div>

      {/* Monthly Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-lg border border-gray-200 dark:border-gray-700"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 dark:text-gray-400 text-sm font-medium">Total Income</p>
              <p className="text-2xl font-bold text-green-600 mt-2">
                ₹{monthlyIncome.toLocaleString()}
              </p>
            </div>
            <div className="w-12 h-12 rounded-lg bg-green-100 text-green-600 flex items-center justify-center">
              <span className="text-2xl">💰</span>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-lg border border-gray-200 dark:border-gray-700"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 dark:text-gray-400 text-sm font-medium">Total Expenses</p>
              <p className="text-2xl font-bold text-red-600 mt-2">
                ₹{monthlyExpenses.toLocaleString()}
              </p>
            </div>
            <div className="w-12 h-12 rounded-lg bg-red-100 text-red-600 flex items-center justify-center">
              <span className="text-2xl">💸</span>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-lg border border-gray-200 dark:border-gray-700"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 dark:text-gray-400 text-sm font-medium">Savings</p>
              <p className={`text-2xl font-bold mt-2 ${monthlySavings >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                ₹{monthlySavings.toLocaleString()}
              </p>
            </div>
            <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${
              monthlySavings >= 0 ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'
            }`}>
              <span className="text-2xl">🏦</span>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Category Spending Pie Chart */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3 }}
          className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-lg border border-gray-200 dark:border-gray-700"
        >
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            Category-wise Spending
          </h3>
          {categoryData.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={categoryData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ category, percent }) => `${category} ${(percent * 100).toFixed(0)}%`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="amount"
                >
                  {categoryData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value) => [`₹${Number(value).toLocaleString()}`, 'Amount']} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[300px] flex items-center justify-center text-sm text-gray-500 dark:text-gray-400">No expenses for selected month</div>
          )}
        </motion.div>

        {/* Budget vs Actual Bar Chart */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.4 }}
          className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-lg border border-gray-200 dark:border-gray-700"
        >
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            Budget vs Actual Spending
          </h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={budgetComparison}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="category" />
              <YAxis />
              <Tooltip content={({ active, payload, label }) => {
                if (active && payload && payload.length) {
                  const b = Number(payload.find(p => p.dataKey === 'budget')?.value || 0);
                  const a = Number(payload.find(p => p.dataKey === 'actual')?.value || 0);
                  const remaining = b - a;
                  return (
                    <div className="bg-white dark:bg-gray-800 p-3 rounded-lg shadow border border-gray-200 dark:border-gray-700 text-sm">
                      <div className="font-semibold mb-1 text-gray-900 dark:text-white">{label}</div>
                      <div className="text-gray-700 dark:text-gray-300">Budget: ₹{Number(b).toLocaleString()}</div>
                      <div className="text-gray-700 dark:text-gray-300">Actual: ₹{Number(a).toLocaleString()}</div>
                      <div className={`font-medium ${remaining >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                        Remaining: ₹{Number(Math.max(0, remaining)).toLocaleString()}
                      </div>
                    </div>
                  );
                }
                return null;
              }} />
              <Bar dataKey="budget" fill="#3b82f6" name="Budget" />
              <Bar dataKey="actual" fill="#ef4444" name="Actual" />
            </BarChart>
          </ResponsiveContainer>
        </motion.div>
      </div>

      {/* Budget Comparison Table */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        className="bg-white dark:bg-gray-800 rounded-xl shadow-lg border border-gray-200 dark:border-gray-700 overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
            Budget Analysis
          </h3>
          {overBudgetCategories.length > 0 && (
            <div className="mt-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 px-4 py-3 rounded-lg text-sm">
              <div className="font-semibold mb-1">Warning: Over-budget categories for {currentMonth}</div>
              <ul className="list-disc pl-5">
                {overBudgetCategories.map((c) => (
                  <li key={c.category}>{c.category}: Spent ₹{c.actual.toLocaleString()} / Limit ₹{c.budget.toLocaleString()}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  Category
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  Budget
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  Spent
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  Remaining
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
              {budgetComparison.map((item, index) => (
                <tr key={index} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                    {item.category}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-300">
                    ₹{item.budget.toLocaleString()}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-300">
                    ₹{Number(item.actual).toLocaleString()}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-300">
                    ₹{Number(item.remainingDisplay).toLocaleString()}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                      item.difference >= 0
                        ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                        : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                    }`}>
                      {item.difference >= 0 ? 'Under Budget' : 'Over Budget'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </motion.div>
    </div>
  );
};

export default Reports;



# 💼 Personal Finance Dashboard

A modern, responsive personal finance dashboard built with React, Vite, and Tailwind CSS. Track your income, expenses, budgets, and generate detailed reports with beautiful visualizations.

## ✨ Features

- **📊 Dashboard**: Overview with summary cards and interactive charts
- **💳 Transactions**: Add, edit, and delete income/expense transactions
- **💰 Budgets**: Set monthly budgets and track spending progress
- **📈 Reports**: Detailed analytics with export functionality
- **🌙 Dark Mode**: Toggle between light and dark themes
- **📱 Responsive**: Works perfectly on desktop, tablet, and mobile
- **🎨 Beautiful UI**: Modern design with smooth animations

## 🚀 Quick Start

### Prerequisites
- Node.js (v16 or higher)
- npm or yarn

### Installation

1. **Clone the repository**
   ```bash
   git clone <your-repo-url>
   cd finance
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start the Backend (in a separate terminal)**
   ```bash
   cd ..\backend
   npm install
   npm run dev
   ```
   Backend will run on `http://localhost:5001`

4. **Configure Frontend API URL**
   The frontend already uses `VITE_API_URL` if present. This repo includes `finance/.env` pointing to `http://localhost:5001` by default. If needed, create or edit `finance/.env`:
   ```
   VITE_API_URL=http://localhost:5001
   ```

5. **Start the Frontend** (in another terminal)
   ```bash
   npm run dev
   ```
   This will start the React app on `http://localhost:5173` (or the next free port)

5. **Open your browser**
   Navigate to `http://localhost:5173` to see the application

## 🛠️ Tech Stack

- **Frontend**: React 19, Vite, Tailwind CSS
- **Routing**: React Router DOM
- **Charts**: Recharts
- **Animations**: Framer Motion
- **UI Components**: Headless UI
- **Backend**: Node.js (Express + Mongoose + Nodemailer)
- **HTTP Client**: Axios

## 📁 Project Structure

```
src/
├── components/          # Reusable UI components
│   ├── Layout.jsx      # Main layout with sidebar and topbar
│   ├── Sidebar.jsx     # Navigation sidebar
│   └── Topbar.jsx      # Top navigation bar
├── pages/              # Page components
│   ├── Dashboard.jsx   # Main dashboard with charts
│   ├── Transactions.jsx # Transaction management
│   ├── Budgets.jsx     # Budget tracking
│   └── Reports.jsx     # Analytics and reports
├── context/            # React context providers
│   └── ThemeContext.jsx # Dark/light theme management
├── services/           # API services
│   └── api.js         # Axios API calls
└── styles/            # Global styles
    └── index.css      # Tailwind CSS imports
```

## 🎯 Key Features Explained

### Dashboard
- **Summary Cards**: Total income, expenses, net worth, and savings
- **Pie Chart**: Expenses breakdown by category
- **Bar Chart**: Monthly income vs expenses comparison
- **Line Chart**: Net worth trend over time

### Transactions
- **CRUD Operations**: Create, read, update, and delete transactions
- **Categories**: Predefined categories for better organization
- **Form Validation**: Ensures data integrity
- **Real-time Updates**: Changes reflect immediately

### Budgets
- **Progress Tracking**: Visual progress bars for each budget
- **Color Coding**: Green (under budget), Yellow (close to limit), Red (over budget)
- **Flexible Categories**: Add custom budget categories
- **Spending Analysis**: Compare actual vs planned spending

### Reports
- **Monthly Analysis**: Filter data by month
- **Export Functionality**: Download reports as CSV
- **Visual Charts**: Pie charts and bar charts for insights
- **Budget Comparison**: Side-by-side budget vs actual spending

## 🎨 Customization

### Adding New Categories
Edit the `categories` array in the respective page components:
- Transactions: `src/pages/Transactions.jsx`
- Budgets: `src/pages/Budgets.jsx`

### Styling
The app uses Tailwind CSS with custom color schemes. Modify `tailwind.config.js` to change the primary colors and theme.

### Dark Mode
Dark mode is implemented using React Context and Tailwind's dark mode classes. The theme preference is saved in localStorage.

## 📊 Data Structure

### Transaction
```json
{
  "id": 1,
  "type": "income|expense",
  "amount": 1000,
  "category": "Salary",
  "date": "2024-01-15",
  "description": "Monthly salary"
}
```

### Budget
```json
{
  "id": 1,
  "category": "Food",
  "limit": 1500,
  "spent": 1200
}
```

## 🚀 Deployment

### Build for Production
```bash
npm run build
```

### Deploy to Vercel/Netlify
1. Build the project
2. Deploy the `dist` folder
3. Set `VITE_API_URL` for production builds and ensure the backend environment variables are configured.

## 📧 Gmail Email Alerts

Email alerts are sent by the backend using Gmail SMTP when a month's expenses exceed income. To enable:

1. Go to `backend/` and copy `.env.example` to `.env` and fill the values:
   - `SMTP_HOST=smtp.gmail.com`
   - `SMTP_PORT=465`
   - `SMTP_USER=your_gmail_address@gmail.com`
   - `SMTP_PASS=your_16_char_app_password` (App Password; see backend README)
2. Restart the backend.
3. On the Dashboard, when expenses exceed income for a month, you'll see an in-app alert and an email will be sent once per month automatically.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## 📝 License

This project is open source and available under the [MIT License](LICENSE).

## 🎉 Acknowledgments

- Built with ❤️ using React and modern web technologies
- Icons from emoji and modern UI patterns
- Charts powered by Recharts
- Animations by Framer Motion

---

**Happy Budgeting! 💰**
import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import dotenv from 'dotenv';
import nodemailer from 'nodemailer';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import mongoSanitize from 'express-mongo-sanitize';
import compression from 'compression';
import morgan from 'morgan';
import Joi from 'joi';
import crypto from 'crypto';
import { encryptText, decryptText } from './crypto.js';

dotenv.config();

const app = express();

// Security & hardening middlewares
app.use(helmet());
app.disable('x-powered-by');
app.use(compression());
app.use(mongoSanitize());
app.use(morgan('combined'));
app.use(express.json({ limit: '200kb' }));

// CORS: restrict to allowed origins
const ALLOWED_ORIGIN = (process.env.ALLOWED_ORIGIN || 'http://localhost:5173').split(',').map(s => s.trim());
app.use(cors({ origin: ALLOWED_ORIGIN }));

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/finance_db';
const PORT = process.env.PORT || 5001;
const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_change_me';
const ALERT_EMAIL_TO = process.env.ALERT_EMAIL_TO || '';
const APP_BASE_URL = process.env.APP_BASE_URL || `http://localhost:${PORT}`;
// Disabled by default; set REQUIRE_EMAIL_VERIFICATION=true in .env to enable
const REQUIRE_EMAIL_VERIFICATION = process.env.REQUIRE_EMAIL_VERIFICATION === 'true';
const SMTP_HOST = process.env.SMTP_HOST || '';
const SMTP_PORT = process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : 465;
const SMTP_USER = process.env.SMTP_USER || '';
const SMTP_PASS = process.env.SMTP_PASS || '';

// Rate limiting
const RATE_LIMIT_WINDOW_MS = Number(process.env.RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000);
const RATE_LIMIT_MAX = Number(process.env.RATE_LIMIT_MAX || 300);
const AUTH_RATE_LIMIT_MAX = Number(process.env.AUTH_RATE_LIMIT_MAX || 30);
const globalLimiter = rateLimit({ windowMs: RATE_LIMIT_WINDOW_MS, max: RATE_LIMIT_MAX, standardHeaders: true, legacyHeaders: false });
const authLimiter = rateLimit({ windowMs: RATE_LIMIT_WINDOW_MS, max: AUTH_RATE_LIMIT_MAX, standardHeaders: true, legacyHeaders: false });
app.use(globalLimiter);

// Encryption key sanity check (warn loudly if missing)
if (!process.env.DATA_ENC_KEY) {
  console.warn('[SECURITY] DATA_ENC_KEY is not set. Sensitive fields will NOT be encrypted. Set DATA_ENC_KEY in backend/.env and restart.');
}

// Schemas
const transactionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  type: { type: String, enum: ['income', 'expense'], required: true },
  amount: { type: Number, required: true },
  category: { type: String, required: true },
  date: { type: String, required: true },
  // Plain description is deprecated; use encDescription
  description: { type: String },
  encDescription: {
    iv: String,
    tag: String,
    data: String,
  },
  // Encrypted mirror of amount for at-rest protection while keeping numeric amount for analytics
  encAmount: {
    iv: String,
    tag: String,
    data: String,
  }
}, { timestamps: true });

const budgetSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  category: { type: String, required: true },
  limit: { type: Number, required: true },
  spent: { type: Number, default: 0 }
}, { timestamps: true });

// Ensure no unique constraint on category (allow multiple budgets per category per user)
budgetSchema.index({ userId: 1, category: 1 }, { unique: false });

const Transaction = mongoose.model('Transaction', transactionSchema);
const Budget = mongoose.model('Budget', budgetSchema);

// User schema
const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true },
  verified: { type: Boolean, default: false },
  verificationTokenHash: { type: String },
  verificationExpires: { type: Date },
  lastVerificationSentAt: { type: Date },
}, { timestamps: true });

const User = mongoose.model('User', userSchema);

// Audit log schema (basic)
const auditLogSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  action: { type: String, required: true },
  entity: { type: String, required: true },
  entityId: { type: String },
  payload: { type: Object },
  ip: { type: String },
  userAgent: { type: String },
}, { timestamps: true });
const AuditLog = mongoose.model('AuditLog', auditLogSchema);

// Validation schemas
const PASSWORD_RE = /^(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>\/?`~]).{8,}$/;
const signupSchema = Joi.object({
  name: Joi.string().min(2).max(100).required(),
  email: Joi.string().email().required(),
  password: Joi.string().pattern(PASSWORD_RE).message('Password must be at least 8 characters and include one uppercase letter, one digit, and one special character').required(),
});
const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().pattern(PASSWORD_RE).required(),
});
const txnSchema = Joi.object({
  type: Joi.string().valid('income', 'expense').required(),
  amount: Joi.number().positive().required(),
  category: Joi.string().min(1).max(100).required(),
  date: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required(),
  description: Joi.string().max(500).allow('').optional(),
});
const budgetSchemaJ = Joi.object({
  category: Joi.string().min(1).max(100).required(),
  limit: Joi.number().min(0).required(),
  spent: Joi.number().min(0).optional(),
});

function validate(schema) {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.body, { abortEarly: false, stripUnknown: true });
    if (error) return res.status(400).json({ message: error.details.map(d => d.message).join(', ') });
    req.body = value;
    next();
  };
}

// Auth routes (rate-limited)
app.post('/auth/signup', authLimiter, validate(signupSchema), async (req, res) => {
  const { name, email, password } = req.body;
  const existing = await User.findOne({ email });
  if (existing) return res.status(409).json({ message: 'Email already in use' });
  const passwordHash = await bcrypt.hash(password, 10);
  if (!REQUIRE_EMAIL_VERIFICATION) {
    // Directly activate and return token
    const user = await User.create({ name, email, passwordHash, verified: true });
    const token = jwt.sign({ sub: user._id, email }, JWT_SECRET, { expiresIn: '7d' });
    return res.status(201).json({ token, user: { id: user._id, name, email } });
  }

  // Require verification: create pending verification and send email
  const verificationToken = crypto.randomBytes(32).toString('hex');
  const verificationTokenHash = crypto.createHash('sha256').update(verificationToken).digest('hex');
  const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h
  const user = await User.create({ name, email, passwordHash, verified: false, verificationTokenHash, verificationExpires, lastVerificationSentAt: new Date() });

  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    console.warn('SMTP not configured: cannot send verification email');
  } else {
    const transporter = nodemailer.createTransport({ host: SMTP_HOST, port: SMTP_PORT, secure: SMTP_PORT === 465, auth: { user: SMTP_USER, pass: SMTP_PASS } });
    const verifyUrl = `${APP_BASE_URL}/auth/verify?token=${verificationToken}`;
    await transporter.sendMail({
      from: `FinTrack <${SMTP_USER}>`,
      to: email,
      subject: 'Verify your FinTrack account',
      text: `Hi ${name},\n\nPlease verify your email by clicking the link: ${verifyUrl}\nThis link expires in 24 hours.\n\nIf you didn't sign up, please ignore this email.`,
    });
  }

  return res.status(201).json({ message: 'Signup successful. Please verify your email to activate your account.' });
});

app.post('/auth/login', authLimiter, validate(loginSchema), async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email });
  if (!user) return res.status(401).json({ message: 'Invalid credentials' });
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return res.status(401).json({ message: 'Invalid credentials' });
  if (REQUIRE_EMAIL_VERIFICATION && !user.verified) return res.status(403).json({ message: 'Email not verified. Please check your inbox or request a new verification email.' });
  const token = jwt.sign({ sub: user._id, email }, JWT_SECRET, { expiresIn: '7d' });
  res.json({ token, user: { id: user._id, name: user.name, email } });
});

// Verify email
app.get('/auth/verify', async (req, res) => {
  try {
    const token = (req.query.token || '').toString();
    if (!token) return res.status(400).json({ message: 'Missing token' });
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const user = await User.findOne({ verificationTokenHash: tokenHash, verificationExpires: { $gt: new Date() } });
    if (!user) return res.status(400).json({ message: 'Invalid or expired verification link' });
    user.verified = true;
    user.verificationTokenHash = undefined;
    user.verificationExpires = undefined;
    await user.save();
    res.json({ message: 'Email verified successfully. You can now log in.' });
  } catch (e) {
    console.error('Verify error', e);
    res.status(500).json({ message: 'Verification failed' });
  }
});

// Resend verification
app.post('/auth/resend-verification', authLimiter, async (req, res) => {
  try {
    const { email } = req.body || {};
    if (!email) return res.status(400).json({ message: 'Email is required' });
    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ message: 'Account not found' });
    if (user.verified) return res.json({ message: 'Account already verified' });

    const now = new Date();
    if (user.lastVerificationSentAt && now - user.lastVerificationSentAt < 60 * 1000) {
      return res.status(429).json({ message: 'Please wait before requesting another email' });
    }

    const verificationToken = crypto.randomBytes(32).toString('hex');
    user.verificationTokenHash = crypto.createHash('sha256').update(verificationToken).digest('hex');
    user.verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
    user.lastVerificationSentAt = now;
    await user.save();

    if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
      return res.status(400).json({ message: 'SMTP is not configured on server' });
    }
    const transporter = nodemailer.createTransport({ host: SMTP_HOST, port: SMTP_PORT, secure: SMTP_PORT === 465, auth: { user: SMTP_USER, pass: SMTP_PASS } });
    const verifyUrl = `${APP_BASE_URL}/auth/verify?token=${verificationToken}`;
    await transporter.sendMail({
      from: `FinTrack <${SMTP_USER}>`,
      to: email,
      subject: 'Verify your FinTrack account',
      text: `Please verify your email by clicking the link: ${verifyUrl}`,
    });

    res.json({ message: 'Verification email sent' });
  } catch (e) {
    console.error('Resend verification failed', e);
    res.status(500).json({ message: 'Failed to send verification email' });
  }
});

function authMiddleware(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: 'Unauthorized' });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload;
    next();
  } catch (e) {
    return res.status(401).json({ message: 'Unauthorized' });
  }
}

// Health/Index route
app.get('/', (req, res) => {
  res.json({
    status: 'ok',
    message: 'Personal Finance API is running',
    endpoints: {
      transactions: {
        list: '/transactions',
        create: '/transactions',
        update: '/transactions/:id',
        delete: '/transactions/:id'
      },
      budgets: {
        list: '/budgets',
        create: '/budgets',
        update: '/budgets/:id',
        delete: '/budgets/:id'
      }
    }
  });
});

// Routes: Transactions
app.get('/transactions', authMiddleware, async (req, res) => {
  const items = await Transaction.find({ userId: req.user.sub }).sort({ createdAt: -1 });
  const mapped = items.map(d => {
    let desc = d.description || '';
    if (!desc && d.encDescription && d.encDescription.iv) {
      try { desc = decryptText(d.encDescription); } catch {}
    }
    return {
      id: d._id,
      _id: d._id,
      userId: d.userId,
      type: d.type,
      amount: d.amount,
      category: d.category,
      date: d.date,
      description: desc,
      createdAt: d.createdAt,
      updatedAt: d.updatedAt,
    };
  });
  res.json(mapped);
});

app.post('/transactions', authMiddleware, validate(txnSchema), async (req, res) => {
  const { description, amount, ...rest } = req.body;
  const payload = { ...rest, amount, userId: req.user.sub };
  // Encrypt sensitive fields
  try { payload.encDescription = encryptText(description || ''); } catch {}
  try { payload.encAmount = encryptText(amount != null ? String(amount) : ''); } catch {}
  // Do not store plaintext description
  payload.description = undefined;
  const doc = await Transaction.create(payload);
  try { await AuditLog.create({ userId: req.user.sub, action: 'create', entity: 'transaction', entityId: String(doc._id), payload: payload, ip: req.ip, userAgent: req.get('user-agent') }); } catch {}
  // Respond with decrypted description
  let desc = '';
  try { desc = decryptText(payload.encDescription); } catch {}
  res.status(201).json({ ...doc.toObject(), description: desc });
});

app.put('/transactions/:id', authMiddleware, validate(txnSchema), async (req, res) => {
  const { id } = req.params;
  const { description, amount, ...rest } = req.body;
  const update = { ...rest, amount };
  // Update encrypted fields
  try { update.encDescription = encryptText(description || ''); } catch {}
  try { update.encAmount = encryptText(amount != null ? String(amount) : ''); } catch {}
  // Remove any lingering plaintext description via $unset + set encrypted fields
  const doc = await Transaction.findOneAndUpdate(
    { _id: id, userId: req.user.sub },
    { $set: update, $unset: { description: "" } },
    { new: true }
  );
  if (doc) { try { await AuditLog.create({ userId: req.user.sub, action: 'update', entity: 'transaction', entityId: String(id), payload: update, ip: req.ip, userAgent: req.get('user-agent') }); } catch {} }
  if (!doc) return res.status(404).json({ message: 'Not found' });
  let desc = '';
  try { desc = decryptText(doc.encDescription); } catch {}
  res.json({ ...doc.toObject(), description: desc });
});

app.delete('/transactions/:id', authMiddleware, async (req, res) => {
  const { id } = req.params;
  await Transaction.findOneAndDelete({ _id: id, userId: req.user.sub });
  try { await AuditLog.create({ userId: req.user.sub, action: 'delete', entity: 'transaction', entityId: String(id), ip: req.ip, userAgent: req.get('user-agent') }); } catch {}
  res.status(204).end();
});

// Routes: Budgets
app.get('/budgets', authMiddleware, async (req, res) => {
  const items = await Budget.find({ userId: req.user.sub }).sort({ category: 1 });
  res.json(items);
});

app.post('/budgets', authMiddleware, validate(budgetSchemaJ), async (req, res) => {
  const payload = { ...req.body, userId: req.user.sub };
  const doc = await Budget.create(payload);
  try { await AuditLog.create({ userId: req.user.sub, action: 'create', entity: 'budget', entityId: String(doc._id), payload: payload, ip: req.ip, userAgent: req.get('user-agent') }); } catch {}
  res.status(201).json(doc);
});

app.put('/budgets/:id', authMiddleware, validate(budgetSchemaJ), async (req, res) => {
  const { id } = req.params;
  const doc = await Budget.findOneAndUpdate({ _id: id, userId: req.user.sub }, req.body, { new: true });
  if (doc) { try { await AuditLog.create({ userId: req.user.sub, action: 'update', entity: 'budget', entityId: String(id), payload: req.body, ip: req.ip, userAgent: req.get('user-agent') }); } catch {} }
  res.json(doc);
});

app.delete('/budgets/:id', authMiddleware, async (req, res) => {
  const { id } = req.params;
  await Budget.findOneAndDelete({ _id: id, userId: req.user.sub });
  try { await AuditLog.create({ userId: req.user.sub, action: 'delete', entity: 'budget', entityId: String(id), ip: req.ip, userAgent: req.get('user-agent') }); } catch {}
  res.status(204).end();
});

// Current user profile
app.get('/me', authMiddleware, async (req, res) => {
  const user = await User.findById(req.user.sub).select('_id name email createdAt');
  if (!user) return res.status(404).json({ message: 'Not found' });
  res.json({ id: user._id, name: user.name, email: user.email, createdAt: user.createdAt });
});

// Alerts: send email
app.post('/alerts/email', authMiddleware, async (req, res) => {
  try {
    const { subject, message } = req.body || {};
    const user = await User.findById(req.user.sub).select('email name');
    const to = ALERT_EMAIL_TO || user?.email;
    if (!to) return res.status(400).json({ message: 'No recipient email configured' });

    if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
      return res.status(400).json({ message: 'SMTP is not configured on server' });
    }

    const transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: SMTP_PORT,
      secure: SMTP_PORT === 465,
      auth: { user: SMTP_USER, pass: SMTP_PASS },
    });

    await transporter.sendMail({
      from: `FinTrack Alerts <${SMTP_USER}>`,
      to,
      subject: subject || 'FinTrack Alert',
      text: message || 'Alert from FinTrack',
    });

    res.json({ ok: true });
  } catch (e) {
    console.error('Email alert failed', e);
    res.status(500).json({ message: 'Failed to send email' });
  }
});

async function start() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log('MongoDB connected');
    
    // Drop the unique index on category field if it exists
    try {
      await mongoose.connection.db.collection('budgets').dropIndex('category_1');
      console.log('Dropped unique index on category field');
    } catch (err) {
      if (err.code !== 27) { // Index not found error
        console.log('No unique index on category field to drop');
      }
    }
    
    app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));
  } catch (err) {
    console.error('Failed to start server', err);
    process.exit(1);
  }
}

start();

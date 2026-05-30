import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import connectDB from './utils/db.js';

// Route Imports
import authRoutes from './routes/authRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import candidateRoutes from './routes/candidateRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load env vars
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

// Connect to Database
connectDB();

const app = express();

// Middlewares
app.use(cors({
  origin: '*', // For local dev flexibility, open to all origins
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Vercel Services strips the /api routePrefix before the request hits Express.
// Local dev receives the full path /api/... via the Vite proxy.
const mountApiRoutes = (prefix = '') => {
  app.use(`${prefix}/auth`, authRoutes);
  app.use(`${prefix}/admin`, adminRoutes);
  app.use(`${prefix}/candidate`, candidateRoutes);
  app.get(`${prefix}/health`, (req, res) => {
    res.status(200).json({ status: 'ok', timestamp: new Date() });
  });
};

mountApiRoutes('/api'); // local dev: /api/auth/...
mountApiRoutes('');     // vercel:    /auth/...   (after /api prefix is stripped)

// Serve frontend in production mode
const frontendDistPath = path.join(__dirname, '../../frontend/dist');
app.use(express.static(frontendDistPath));

app.get('*', (req, res, next) => {
  const apiPaths = ['/api', '/auth', '/admin', '/candidate', '/health'];
  if (apiPaths.some((p) => req.path === p || req.path.startsWith(`${p}/`))) {
    return next();
  }
  res.sendFile(path.join(frontendDistPath, 'index.html'));
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    message: 'An internal server error occurred',
    error: process.env.NODE_ENV === 'development' ? err.message : {}
  });
});

let server;
if (process.env.NODE_ENV !== 'production' || process.env.VERCEL !== '1') {
  const PORT = process.env.PORT || 5001;
  server = app.listen(PORT, () =>
    console.log(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`)
  );
  
  // Extend socket timeout to 5 minutes to handle long code execution runs
  // Default Node.js HTTP server timeout is 2 min; code runs can take up to ~15s total
  server.timeout = 300000; // 5 minutes
  server.keepAliveTimeout = 310000;
}

export default app;



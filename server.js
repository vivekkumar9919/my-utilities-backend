require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

// Import routes
const authRoutes = require('./routes/auth');
const dataRoutes = require('./routes/data');
const jobsRoutes = require('./routes/jobs');
const statsRoutes = require('./routes/stats');

const app = express();
const PORT = process.env.PORT || 5001;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';
// Note: If using a custom DB name, include it in the URI or use mongoose.connect options.
// Example: mongoose.connect(`${MONGODB_URI}/${process.env.DB_NAME || 'linkedin_jobs'}`)
const DB_NAME = process.env.DB_NAME || 'linkedin_jobs';
const FULL_URI = MONGODB_URI.endsWith('/') ? `${MONGODB_URI}${DB_NAME}` : `${MONGODB_URI}/${DB_NAME}`;

// Middleware
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  optionsSuccessStatus: 200
}));
app.use(express.json());

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/data', dataRoutes);
app.use('/api/jobs', jobsRoutes);
app.use('/api/stats', statsRoutes);

// Error Handler
app.use((err, req, res, next) => {
  console.error('Unhandled Error:', err);
  res.status(500).json({ message: err.message || 'Internal Server Error' });
});

mongoose.connect(FULL_URI)
  .then(() => {
    console.log(`✅ Connected to MongoDB via Mongoose at ${FULL_URI}`);
    app.listen(PORT, () => console.log(`🚀 Backend server is running on port ${PORT}`));
  })
  .catch(err => {
    console.error('❌ MongoDB connection error:', err);
    process.exit(1);
  });

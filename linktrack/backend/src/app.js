const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const env = require('./config/env');
const authRoutes = require('./routes/auth.routes');
const urlRoutes = require('./routes/url.routes');
const redirectRoutes = require('./routes/redirect.routes');
const errorHandler = require('./middleware/errorHandler');
const notFound = require('./middleware/notFound');

const app = express();

app.use(helmet());
app.use(cors({ origin: env.CLIENT_ORIGIN }));
app.use(express.json({ limit: '10kb' }));
app.use(morgan(':method :url :status :response-time ms'));

app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'LinkTrack API is healthy',
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/urls', urlRoutes);

// Keep this public catch-all after every API route.
app.use('/', redirectRoutes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;

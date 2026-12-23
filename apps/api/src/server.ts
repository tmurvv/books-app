import express from 'express';
import { connectDatabase, closeDatabase } from './database/connection.js';
import { initializeCollections } from './database/collections.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { catalogueRouter } from './routes/catalogue-routes.js';
import { userEngagementRouter } from './routes/user-engagement-routes.js';

const app = express();
const PORT = process.env.PORT || 6050;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get('/api', (req, res) => {
  res.json({ message: 'Books App API' });
});
app.use('/api', catalogueRouter);
app.use('/api', userEngagementRouter);
app.use(notFoundHandler);
app.use(errorHandler);

const startServer = async () => {
  try {
    // Connect to database
    await connectDatabase();

    // Initialize collections if needed
    await initializeCollections();

    // Start server
    app.listen(PORT, () => {
      console.log(`✓ Server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\nShutting down...');
  await closeDatabase();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\nShutting down...');
  await closeDatabase();
  process.exit(0);
});

startServer();

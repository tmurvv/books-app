import { config } from 'dotenv';
import { connectDatabase, closeDatabase } from '../database/connection.js';
import { initializeCollections, initializeIndexes } from '../database/collections.js';

config();

const main = async () => {
  try {
    await connectDatabase();
    await initializeCollections();
    await initializeIndexes();
    console.log('\n✓ Database initialized successfully');
  } catch (error) {
    console.error('Error initializing database:', error);
    process.exit(1);
  } finally {
    await closeDatabase();
  }
};

main();

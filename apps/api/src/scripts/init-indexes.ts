import { config } from 'dotenv';
import { connectDatabase, closeDatabase } from '../database/connection.js';
import { initializeIndexes } from '../database/collections.js';

config();

const main = async () => {
  try {
    await connectDatabase();
    await initializeIndexes();
    console.log('\n✓ Indexes initialized successfully');
  } catch (error) {
    console.error('Error initializing indexes:', error);
    process.exit(1);
  } finally {
    await closeDatabase();
  }
};

main();

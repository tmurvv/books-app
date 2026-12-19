import { MongoClient, Db, MongoClientOptions } from 'mongodb';

let client: MongoClient | null = null;
let database: Db | null = null;

const getMongoUri = (): string => {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI environment variable is not set');
  }
  return uri;
};

export const connectDatabase = async (): Promise<Db> => {
  if (database) {
    return database;
  }

  const uri = getMongoUri();
  const options: MongoClientOptions = {
    maxPoolSize: 10,
    minPoolSize: 2,
  };

  client = new MongoClient(uri, options);
  await client.connect();
  database = client.db();
  
  console.log('✓ Connected to MongoDB');
  return database;
};

export const getDatabase = (): Db => {
  if (!database) {
    throw new Error('Database not connected. Call connectDatabase() first.');
  }
  return database;
};

export const closeDatabase = async (): Promise<void> => {
  if (client) {
    await client.close();
    client = null;
    database = null;
    console.log('✓ Disconnected from MongoDB');
  }
};

export const isConnected = (): boolean => {
  return database !== null;
};

import { getDatabase } from './connection.js';

export const initializeCollections = async (): Promise<void> => {
  const db = getDatabase();

  const collections = [
    'authors',
    'publishers',
    'categories',
    'books',
    'userEngagement',
    'blogs',
    'aiInteractions',
    'tags',
  ];

  for (const name of collections) {
    const exists = await db.listCollections({ name }).hasNext();
    if (!exists) {
      await db.createCollection(name);
      console.log(`✓ Created collection: ${name}`);
    }
  }
};

export const initializeIndexes = async (): Promise<void> => {
  const db = getDatabase();

  // Authors indexes
  await db.collection('authors').createIndex({ id: 1 }, { unique: true });
  await db.collection('authors').createIndex({ lastName: 1, firstName: 1 });

  // Publishers indexes
  await db.collection('publishers').createIndex({ id: 1 }, { unique: true });
  await db.collection('publishers').createIndex({ name: 1 });

  // Categories indexes
  await db.collection('categories').createIndex({ id: 1 }, { unique: true });
  await db.collection('categories').createIndex({ name: 1 });

  // Books indexes
  await db.collection('books').createIndex({ id: 1 }, { unique: true });
  await db.collection('books').createIndex({ title: 1 });
  await db.collection('books').createIndex({ authorIds: 1 });
  await db.collection('books').createIndex({ publisherId: 1 });
  await db.collection('books').createIndex({ primaryFormat: 1 });
  await db.collection('books').createIndex({ secondaryCategoryIds: 1 });
  await db.collection('books').createIndex({ tagIds: 1 });

  // UserEngagement indexes
  await db.collection('userEngagement').createIndex({ id: 1 }, { unique: true });
  await db.collection('userEngagement').createIndex({ bookId: 1 }, { unique: true });
  await db.collection('userEngagement').createIndex({ acquisitionStatus: 1 });
  await db.collection('userEngagement').createIndex({ readingStatus: 1 });

  // AIInteractions indexes
  await db.collection('aiInteractions').createIndex({ id: 1 }, { unique: true });
  await db.collection('aiInteractions').createIndex({ userEngagementId: 1 });
  await db.collection('aiInteractions').createIndex({ tagIds: 1 });

  // Tags indexes
  await db.collection('tags').createIndex({ id: 1 }, { unique: true });
  await db.collection('tags').createIndex({ name: 1 });
  await db.collection('tags').createIndex({ normalizedName: 1 }, { unique: true });

  // Blogs indexes
  await db.collection('blogs').createIndex({ id: 1 }, { unique: true });
  await db.collection('blogs').createIndex({ bookId: 1 });
  await db.collection('blogs').createIndex({ tagIds: 1 });
  await db.collection('blogs').createIndex({ createdOn: -1 });

  console.log('✓ Initialized all indexes');
};

# Books App

A full-stack personal literary library application built with React, Node.js, Express, and MongoDB.

**Initial focus:** Oxford World's Classics catalogue (488 titles)

## Features

- Personal book catalogue management
- Reading progress tracking
- AI-assisted literary discussions
- Blog/journal entries
- User-defined tags and categories
- Author and publisher information

## Technology Stack

### Frontend

- React 18
- TypeScript
- Vite
- Tailwind CSS
- Vitest

### Backend

- Node.js 24
- Express
- TypeScript
- MongoDB (native driver)
- Vitest

### Shared

- Monorepo structure with pnpm workspaces
- ES modules
- Named exports
- Shared types package

## Project Structure

```
books-app/
├── apps/
│   ├── web/          (React frontend)
│   └── api/          (Express backend)
├── packages/
│   └── shared/       (Shared types & utilities)
├── scripts/
│   └── import-catalogue/
├── docs/
└── package.json      (Root workspace config)
```

## Setup

### Prerequisites

- Node.js 24+
- pnpm 8+
- MongoDB 5+ (local or remote)

### Installation

```bash
# Clone the repository
git clone https://github.com/tmurvv/books-app.git
cd books-app

# Copy environment file
cp .env.example .env

# Install dependencies
pnpm install

# Initialize database
pnpm db:init

# Create indexes
pnpm db:indexes
```

### Environment Variables

Create `.env` in the root directory:

```
MONGO_URI=mongodb://localhost:27017?directConnection=true
NODE_ENV=development
PORT=6050
```

## Development

### Start All Services

```bash
# Frontend (http://localhost:5173) + Backend (http://localhost:5000)
pnpm dev
```

### Start Specific Services

```bash
# Frontend only
pnpm dev:web

# Backend only
pnpm dev:api
```

### Running Tests

```bash
# All tests
pnpm test

# Backend tests only
pnpm test:api

# Frontend tests only
pnpm test:web
```

## Database Commands

```bash
# Initialize collections and indexes
pnpm db:init

# Recreate all indexes
pnpm db:indexes

# Import prepared author biographies
pnpm import:authors

# Import prepared book batch
pnpm import:books

# Replace secondary categories from the prepared dataset
pnpm import:categories

# Import prepared tags
pnpm import:tags

# Import Oxford World's Classics catalogue
pnpm import:catalogue
```

## Production

```bash
# Build all packages
pnpm build

# Run production server
cd apps/api
pnpm start
```

## Data Model

The application follows a strict data model documented in the MongoDB architecture document:

### Collections

1. **authors** - Author information with alternate names, birth/death dates, biography
2. **publishers** - Publisher details
3. **categories** - Secondary categories
4. **books** - Literary works (not specific editions)
5. **userEngagement** - User's personal relationship with books (acquisition and reading status)
6. **blogs** - User's blog and journal entries
7. **aiInteractions** - AI-assisted discussions linked to userEngagement
8. **tags** - User-defined tags

### Global Conventions

- Every document has MongoDB `_id` (ObjectId) + application `id` (UUID)
- All references use UUID `id`, not MongoDB `_id`
- Timestamps: `createdOn` and `updatedOn` (ISO Date)
- Application code must use `id` for references

### Key Relationships

- **books** → **authors** (many-to-many via authorIds)
- **books** → **publishers** (many-to-one via publisherId)
- **books** → **categories** (many-to-many via secondaryCategoryIds)
- **userEngagement** → **books** (one-to-one per book)
- **aiInteractions** → **userEngagement** (many-to-one)
- **blogs** & **aiInteractions** → **tags** (many-to-many via tagIds)

### Primary Literary Formats

Fixed enums (not database-managed):

- Fiction
- Poetry
- Drama
- Essays & Criticism
- Philosophy & Ideas
- History
- Biography & Memoir
- Letters & Speeches

## Catalogue Import

The application includes a process to import the initial 488 Oxford World's Classics titles:

```bash
pnpm import:catalogue

# Sample dry run (first 4 rows)
pnpm import:catalogue -- --dry-run --limit=4

# Sample dry run with Open Library enrichment
pnpm import:catalogue -- --dry-run --limit=4 --enrich=open-library

# Spread-out sample rows with full dry-run documents
pnpm import:catalogue -- --dry-run --rows=2,120,300,480 --enrich=open-library --show-documents

# Full dry run
pnpm import:catalogue -- --dry-run

# Write mode
pnpm import:catalogue -- --write
```

This process:

- Reads from the CSV source (scripts/import-catalogue/OWC-Title-List-Oct26.csv)
- Creates or matches authors
- Creates or matches publishers
- Generates application UUIDs
- Avoids duplicates
- Reports import statistics, duplicate groups, and review-required rows

## Notes

- This is an early-stage implementation focused on technical foundation
- Visual design is intentionally deferred (simple, functional layouts only)
- Do not modify the agreed data model without explicit approval
- Keep database access explicit and consistent with the data model

## Git Remote

```bash
# Verify remote
git remote -v

# Should show:
# origin    https://github.com/tmurvv/books-app.git (fetch)
# origin    https://github.com/tmurvv/books-app.git (push)
```

## License

Private project

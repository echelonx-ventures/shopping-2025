# Search Service

A unified search service for the AI-Powered E-Commerce Platform that supports multiple search providers with automatic fallback.

## Features

- **Multiple Search Providers**: Elasticsearch (primary), Meilisearch (alternative), Database (MySQL fallback)
- **Automatic Fallback**: If primary provider fails, automatically falls back to next available provider
- **Unified Interface**: Consistent API regardless of underlying search engine
- **Full-Text Search**: Supports full-text search, filtering, faceting, and highlighting
- **Real-time Indexing**: Index, update, and delete documents in real-time
- **Health Monitoring**: Built-in health checks for all providers

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      Search Service                         │
├─────────────────────────────────────────────────────────────┤
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐  │
│  │Elasticsearch│  │ Meilisearch │  │    Database         │  │
│  │  Provider   │  │  Provider   │  │   (MySQL) Provider  │  │
│  └──────┬──────┘  └──────┬──────┘  └──────────┬──────────┘  │
│         │                │                     │             │
│         └────────────────┼─────────────────────┘             │
│                          ▼                                   │
│              ┌─────────────────────┐                          │
│              │  SearchProvider     │                          │
│              │    Interface        │                          │
│              └──────────┬──────────┘                          │
│                         │                                      │
│              ┌──────────▼──────────┐                          │
│              │   Search Manager    │                          │
│              │  (Fallback Logic)   │                          │
│              └──────────┬──────────┘                          │
└─────────────────────────┼────────────────────────────────────┘
                          │
         ┌────────────────┼────────────────┐
         ▼                ▼                ▼
   ┌──────────┐    ┌──────────┐    ┌──────────┐
   │ Products │    │Categories│    │  Custom  │
   │  Index   │    │  Index   │    │  Indices │
   └──────────┘    └──────────┘    └──────────┘
```

## Supported Providers

### 1. Elasticsearch (Primary)
- **Best for**: Production environments, large datasets, complex queries
- **Features**: Full-text search, aggregations, highlighting, fuzzy search, geo-search
- **Requirements**: Elasticsearch 8.x

### 2. Meilisearch (Alternative)
- **Best for**: Quick setup, typo tolerance, faceted search
- **Features**: Instant search, typo tolerance, faceting, filtering
- **Requirements**: Meilisearch v1.x

### 3. Database (MySQL Fallback)
- **Best for**: Development, small datasets, when search engines unavailable
- **Features**: LIKE queries, full-text search (MySQL FULLTEXT indexes)
- **Requirements**: MySQL 8.x

## Installation

```bash
cd backend/search-service
npm install
```

## Configuration

Copy `.env.example` to `.env` and configure:

```bash
cp .env.example .env
```

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `NODE_ENV` | Environment | `development` |
| `SEARCH_SERVICE_PORT` | Service port | `3012` |
| `DB_HOST` | MySQL host | `localhost` |
| `DB_PORT` | MySQL port | `3306` |
| `DB_USER` | MySQL user | `ecommerce_user` |
| `DB_PASSWORD` | MySQL password | `securepassword` |
| `DB_NAME` | MySQL database | `ecommerce_platform` |
| `ELASTICSEARCH_NODE` | Elasticsearch URL | `http://localhost:9200` |
| `ELASTICSEARCH_USERNAME` | Elasticsearch username | `elastic` |
| `ELASTICSEARCH_PASSWORD` | Elasticsearch password | - |
| `MEILISEARCH_HOST` | Meilisearch URL | `http://localhost:7700` |
| `MEILISEARCH_API_KEY` | Meilisearch API key | `masterKey` |
| `JWT_SECRET` | Shared JWT secret | - |

## Running the Service

### Development
```bash
npm run dev
```

### Production
```bash
npm start
```

### With Docker Compose
```bash
# From project root
docker-compose --profile dev up -d search-service elasticsearch meilisearch
```

## API Endpoints

### Health Check
```
GET /health
```

### Product Search
```
GET /products?q=search_term&category_id=1&min_price=10&max_price=100&page=1&limit=20
```

### Advanced Product Search
```
POST /products/search
{
  "query": "search term",
  "filters": [{ "field": "category_id", "value": 1 }],
  "from": 0,
  "size": 20,
  "sort": [["price", "asc"]],
  "attributes": ["name", "price", "image"],
  "highlight": true
}
```

### Get Product by ID
```
GET /products/:prod_id
```

### Index Product
```
POST /products
{
  "prod_id": 1,
  "name": "Product Name",
  "description": "Product description",
  "price": 99.99,
  "category_id": 1,
  "brand": "Brand Name"
}
```

### Bulk Index Products
```
POST /products/bulk
{
  "products": [
    { "prod_id": 1, "name": "Product 1" },
    { "prod_id": 2, "name": "Product 2" }
  ]
}
```

### Update Product
```
PUT /products/:prod_id
{
  "name": "Updated Name",
  "price": 149.99
}
```

### Delete Product
```
DELETE /products/:prod_id
```

### Category Search
```
GET /categories?q=electronics
```

### Index Management
```
GET    /stats/:indexName       # Get index statistics
POST   /indices/:indexName     # Create index
DELETE /indices/:indexName     # Delete index
POST   /indices/:indexName/refresh  # Refresh index
```

### Provider Status
```
GET /providers
```

## Using in Other Services

### Initialize Search Provider

```javascript
const { createProvider } = require('search-service/providers');

// Create Elasticsearch provider
const esProvider = await createProvider('elasticsearch', {
  node: 'http://localhost:9200',
  username: 'elastic',
  password: 'password'
});

// Create Meilisearch provider
const msProvider = await createProvider('meilisearch', {
  host: 'http://localhost:7700',
  apiKey: 'masterKey'
});

// Create Database provider
const dbProvider = await createProvider('database', {
  host: 'localhost',
  user: 'root',
  password: 'password',
  database: 'ecommerce_platform'
});
```

### Search Products

```javascript
// Simple search
const results = await provider.search('products', { q: 'laptop' });

// Advanced search with filters
const results = await provider.search('products', {
  q: 'laptop',
  filter: { category_id: 1, brand: 'Apple' }
}, {
  from: 0,
  size: 20,
  sort: [['price', 'asc']]
});

// Elasticsearch advanced search (if using Elasticsearch provider)
const results = await provider.advancedSearch('products', {
  query: { match: { name: 'laptop' } },
  filters: [{ term: { category_id: 1 } }],
  aggs: { brands: { terms: { field: 'brand' } } }
});
```

### Index Documents

```javascript
// Single document
await provider.indexDocument('products', {
  id: 'prod-123',
  name: 'MacBook Pro',
  price: 2499,
  category_id: 1
});

// Bulk index
await provider.bulkIndex('products', [
  { id: 'prod-1', name: 'Product 1' },
  { id: 'prod-2', name: 'Product 2' }
]);
```

## Testing

```bash
# Run all tests
npm test

# Run with coverage
npm test -- --coverage
```

## Provider Priority

The service automatically selects providers in this order:
1. Elasticsearch (if configured and healthy)
2. Meilisearch (if configured and healthy)
3. Database (always available as fallback)

You can customize the priority by setting `PROVIDER_PRIORITY` environment variable.

## Monitoring

The service exposes health check endpoints for monitoring:
- `GET /health` - Overall service health
- `GET /providers` - Individual provider status

## License

MIT
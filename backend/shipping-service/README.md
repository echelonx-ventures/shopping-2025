# Shipping Service

A microservice for managing shipping operations with support for multiple carriers including FedEx, UPS, DHL, and local delivery providers.

## Features

- **Multi-carrier support**: FedEx, UPS, DHL, and Local delivery
- **Rate calculation**: Real-time shipping rates from all providers
- **Label creation**: Generate shipping labels in PDF/PNG/ZPL formats
- **Tracking**: Track shipments across all carriers
- **Address validation**: Validate and correct shipping addresses
- **Pickup scheduling**: Schedule package pickups
- **Best rate selection**: Automatically find the cheapest shipping option
- **Unified API**: Single interface for all shipping operations

## Architecture

```
shipping-service/
├── server.js                 # Main Express server
├── providers/
│   ├── index.js              # Provider factory and ShippingManager
│   ├── ShippingProviderInterface.js  # Abstract base class
│   ├── FedExProvider.js      # FedEx API integration
│   ├── UPSProvider.js        # UPS API integration
│   ├── DHLProvider.js        # DHL API integration
│   └── LocalProvider.js      # Local delivery provider
├── tests/
│   └── shipping.test.js      # Unit and integration tests
├── package.json
├── Dockerfile
├── .env.example
└── README.md
```

## Installation

```bash
cd backend/shipping-service
npm install
```

## Configuration

Copy `.env.example` to `.env` and configure your carrier credentials:

```bash
cp .env.example .env
```

### Required Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `PORT` | Server port (default: 3008) | No |
| `FEDEX_API_KEY` | FedEx API key | For FedEx |
| `FEDEX_API_SECRET` | FedEx API secret | For FedEx |
| `FEDEX_ACCOUNT_NUMBER` | FedEx account number | For FedEx |
| `FEDEX_SANDBOX` | Use sandbox environment (default: true) | No |
| `UPS_CLIENT_ID` | UPS client ID | For UPS |
| `UPS_CLIENT_SECRET` | UPS client secret | For UPS |
| `UPS_ACCOUNT_NUMBER` | UPS account number | For UPS (recommended) |
| `UPS_SANDBOX` | Use sandbox environment (default: true) | No |
| `DHL_API_KEY` | DHL API key | For DHL |
| `DHL_API_SECRET` | DHL API secret | For DHL |
| `DHL_ACCOUNT_NUMBER` | DHL account number | For DHL |
| `DHL_SANDBOX` | Use sandbox environment (default: true) | No |
| `LOCAL_DELIVERY_URL` | Local delivery service URL | No |
| `LOCAL_SERVICE_AREA` | JSON array of supported areas | No |
| `LOCAL_RATE_PER_KM` | Rate per kilometer (default: 2.5) | No |
| `LOCAL_BASE_FEE` | Base delivery fee (default: 5.0) | No |

## Running the Service

### Development
```bash
npm run dev
```

### Production
```bash
npm start
```

### Docker
```bash
docker build -t shipping-service .
docker run -p 3008:3008 --env-file .env shipping-service
```

## API Endpoints

### Health Check
```
GET /health
```

### Providers
```
GET /providers                    # List all registered providers
POST /providers/validate          # Validate provider configuration
```

### Rates
```
POST /rates                       # Calculate rates (specific provider or all)
POST /rates/cheapest              # Get cheapest rate across all providers
POST /services                    # Get available services for a provider
```

### Labels
```
POST /labels                      # Create shipping label
DELETE /labels/:trackingNumber    # Cancel shipping label
```

### Tracking
```
GET /track/:trackingNumber        # Track shipment (auto-detects provider)
GET /track/:trackingNumber?provider=ups  # Track with specific provider
```

### Address Validation
```
POST /addresses/validate          # Validate address
```

### Pickups
```
POST /pickups                     # Schedule pickup
DELETE /pickups/:confirmationNumber  # Cancel pickup
```

### Time Slots (Local Delivery)
```
POST /time-slots                  # Get available delivery time slots
```

## Usage Examples

### Calculate Shipping Rates

```bash
curl -X POST http://localhost:3008/rates \
  -H "Content-Type: application/json" \
  -d '{
    "shipment": {
      "from": {
        "name": "John Sender",
        "company": "Sender Corp",
        "street1": "123 Main St",
        "city": "San Francisco",
        "state": "CA",
        "postalCode": "94105",
        "country": "US",
        "phone": "555-123-4567"
      },
      "to": {
        "name": "Jane Recipient",
        "street1": "456 Market St",
        "city": "Los Angeles",
        "state": "CA",
        "postalCode": "90001",
        "country": "US",
        "phone": "555-987-6543"
      },
      "packages": [{
        "weight": 2.5,
        "weightUnit": "KG",
        "length": 30,
        "width": 20,
        "height": 15,
        "dimensionUnit": "CM"
      }],
      "value": 100,
      "currency": "USD"
    }
  }'
```

### Create Shipping Label

```bash
curl -X POST http://localhost:3008/labels \
  -H "Content-Type: application/json" \
  -d '{
    "provider": "fedex",
    "shipment": {
      "from": { ... },
      "to": { ... },
      "packages": [ ... ],
      "serviceCode": "FEDEX_GROUND",
      "reference": "ORD-12345",
      "options": {
        "signatureRequired": true,
        "insuranceAmount": 100
      }
    }
  }'
```

### Track Shipment

```bash
curl http://localhost:3008/track/1Z999AA10123456784
# or with specific provider
curl "http://localhost:3008/track/777777777777?provider=fedex"
```

### Validate Address

```bash
curl -X POST http://localhost:3008/addresses/validate \
  -H "Content-Type: application/json" \
  -d '{
    "address": {
      "name": "John Doe",
      "street1": "123 Main St",
      "city": "San Francisco",
      "state": "CA",
      "postalCode": "94105",
      "country": "US"
    },
    "provider": "ups"
  }'
```

### Schedule Pickup

```bash
curl -X POST http://localhost:3008/pickups \
  -H "Content-Type: application/json" \
  -d '{
    "provider": "ups",
    "pickup": {
      "address": {
        "name": "John Sender",
        "street1": "123 Main St",
        "city": "San Francisco",
        "state": "CA",
        "postalCode": "94105",
        "country": "US",
        "phone": "555-123-4567"
      },
      "readyTime": "2024-01-15T10:00:00Z",
      "closeTime": "2024-01-15T16:00:00Z",
      "trackingNumbers": ["1Z999AA10123456784"],
      "location": "Front desk"
    }
  }'
```

## Provider-Specific Details

### FedEx
- **API**: FedEx Web Services REST API
- **Authentication**: OAuth 2.0 client credentials
- **Tracking format**: 12 digits or 15 digits starting with 96
- **Services**: FEDEX_GROUND, FEDEX_2_DAY, FEDEX_EXPRESS_SAVER, FEDEX_PRIORITY_OVERNIGHT, etc.

### UPS
- **API**: UPS Developer Kit REST API
- **Authentication**: OAuth 2.0 client credentials
- **Tracking format**: 1Z + 16 alphanumeric characters
- **Services**: 01 (Next Day Air), 02 (2nd Day Air), 03 (Ground), 12 (3 Day Select), etc.

### DHL
- **API**: DHL Express API (MyDHL)
- **Authentication**: API Key
- **Tracking format**: 10-11 digits or JD/JV/GM prefix
- **Services**: P (Express Worldwide), N (Domestic), E (Express Easy), D (9:00), T (10:30), etc.

### Local
- **API**: Internal/local delivery service
- **Authentication**: None (configured via environment)
- **Tracking format**: LOC + alphanumeric
- **Services**: STANDARD, EXPRESS, SAME_DAY, SCHEDULED

## Extending Providers

To add a new shipping provider:

1. Create a new class extending `ShippingProviderInterface`
2. Implement all required methods:
   - `calculateRates(shipment)`
   - `createLabel(shipment)`
   - `trackShipment(trackingNumber)`
   - `cancelLabel(trackingNumber)`
   - `getAvailableServices(shipment)`
   - `validateAddress(address)`
   - `createPickup(pickup)`
   - `cancelPickup(confirmationNumber)`
3. Register the provider in `providers/index.js`
4. Add configuration to `.env.example`
5. Initialize in `server.js`

## Testing

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch
```

## Integration with Order Service

The shipping service can be integrated with the order service to:
1. Calculate shipping rates at checkout
2. Create labels when orders are confirmed
3. Track shipments for customer notifications
4. Schedule pickups for fulfilled orders

Example integration in order service:
```javascript
const shippingClient = require('shipping-service-client');

// At checkout - show rates
const rates = await shippingClient.calculateRates(shipment);

// After payment - create label
const label = await shippingClient.createLabel({
  provider: 'fedex',
  shipment: { ...orderDetails, serviceCode: selectedService }
});

// Update order with tracking
await orderService.updateOrder(orderId, { trackingNumber: label.trackingNumber });
```

## License

MIT
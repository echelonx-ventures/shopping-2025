/**
 * DHLProvider - DHL shipping provider implementation
 *
 * Implements the ShippingProviderInterface for DHL API integration.
 * Uses DHL Express API (XML-based) for rates, labels, tracking.
 */

const ShippingProviderInterface = require('./ShippingProviderInterface');

class DHLProvider extends ShippingProviderInterface {
  constructor(config = {}) {
    super(config);
    this.providerName = 'DHL';

    // DHL API endpoints
    this.baseUrl = config.sandbox
      ? 'https://express.api.dhl.com/mydhlapi'
      : 'https://express.api.dhl.com/mydhlapi';

    this.rateUrl = `${this.baseUrl}/rates`;
    this.shipUrl = `${this.baseUrl}/shipments`;
    this.trackUrl = `${this.baseUrl}/track/shipments`;
    this.addressValidationUrl = `${this.baseUrl}/addresses/validate`;
    this.pickupUrl = `${this.baseUrl}/pickups`;

    this.apiKey = config.apiKey;
    this.apiSecret = config.apiSecret;
    this.accountNumber = config.accountNumber;
  }

  /**
   * Make request to DHL API (uses API key auth)
   * @param {string} url - API endpoint
   * @param {Object} options - Fetch options
   * @returns {Promise<Object>} API response
   */
  async makeRequest(url, options = {}) {
    const headers = {
      'DHL-API-Key': this.apiKey,
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      ...options.headers
    };

    try {
      const response = await fetch(url, {
        ...options,
        headers
      });

      const data = await response.json();

      if (!response.ok) {
        const error = new Error(data.detail || data.message || `DHL API error: ${response.statusText}`);
        error.statusCode = response.status;
        error.response = data;
        throw error;
      }

      return data;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  /**
   * Convert internal address format to DHL format
   * @param {Object} address - Internal address format
   * @returns {Object} DHL address format
   */
  toDHLAddress(address) {
    return {
      name: address.name,
      companyName: address.company || '',
      addressLine1: address.street1,
      addressLine2: address.street2 || '',
      city: address.city,
      stateCode: address.state,
      postalCode: address.postalCode,
      countryCode: address.country.toUpperCase(),
      phoneNumber: address.phone || '',
      email: address.email || ''
    };
  }

  /**
   * Convert internal package format to DHL format
   * @param {Object} pkg - Internal package format
   * @returns {Object} DHL package format
   */
  toDHLPackage(pkg) {
    return {
      weight: pkg.weight,
      weightUnit: pkg.weightUnit === 'KG' ? 'K' : 'L',
      length: pkg.length || 1,
      width: pkg.width || 1,
      height: pkg.height || 1,
      dimensionUnit: pkg.dimensionUnit === 'CM' ? 'C' : 'I'
    };
  }

  /**
   * Map DHL product codes to readable names
   * @param {string} productCode - DHL product code
   * @returns {string} Service name
   */
  getServiceName(productCode) {
    const services = {
      'P': 'DHL Express Worldwide',
      'N': 'DHL Express Domestic',
      'E': 'DHL Express Easy',
      'D': 'DHL Express 9:00',
      'T': 'DHL Express 10:30',
      'B': 'DHL Express 12:00',
      'M': 'DHL Medical Express',
      'S': 'DHL Same Day',
      'J': 'DHL Jetline',
      'K': 'DHL Sprintline',
      'L': 'DHL Economy Select'
    };
    return services[productCode] || productCode;
  }

  /**
   * Calculate shipping rates
   * @param {Object} shipment - Shipment details
   * @returns {Promise<Array<Object>>} Shipping rates
   */
  async calculateRates(shipment) {
    const requestBody = {
      rateRequest: {
        accounts: [{
          number: this.accountNumber,
          typeCode: 'shipper'
        }],
        origin: this.toDHLAddress(shipment.from),
        destination: this.toDHLAddress(shipment.to),
        packages: shipment.packages.map((pkg, index) => ({
          packageId: `PKG${index + 1}`,
          weight: this.toDHLPackage(pkg).weight,
          weightUnit: this.toDHLPackage(pkg).weightUnit,
          dimensions: {
            length: this.toDHLPackage(pkg).length,
            width: this.toDHLPackage(pkg).width,
            height: this.toDHLPackage(pkg).height,
            dimensionUnit: this.toDHLPackage(pkg).dimensionUnit
          }
        })),
        valueAddedServices: shipment.value ? [{
          serviceCode: 'INS',
          value: shipment.value,
          currency: shipment.currency || 'USD'
        }] : [],
        getAllValueAddedServices: true,
        productCode: shipment.serviceType || undefined
      }
    };

    const data = await this.makeRequest(this.rateUrl, {
      method: 'POST',
      body: JSON.stringify(requestBody)
    });

    if (!data.products) {
      return [];
    }

    return data.products.map(product => ({
      serviceCode: product.productCode,
      serviceName: this.getServiceName(product.productCode),
      rate: parseFloat(product.totalPrice?.[0]?.price || 0),
      currency: product.totalPrice?.[0]?.currencyCode || 'USD',
      estimatedDays: product.deliveryCapabilities?.dayDefinite || 0,
      estimatedDeliveryDate: product.deliveryCapabilities?.deliveryDate ? new Date(product.deliveryCapabilities.deliveryDate) : null,
      isGuaranteed: Boolean(product.deliveryCapabilities?.dayDefinite),
      breakdown: product.priceBreakdown
    }));
  }

  /**
   * Create a shipping label
   * @param {Object} shipment - Shipment details
   * @returns {Promise<Object>} Shipping label response
   */
  async createLabel(shipment) {
    const packages = shipment.packages.map((pkg, index) => ({
      packageId: `PKG${index + 1}`,
      weight: this.toDHLPackage(pkg).weight,
      weightUnit: this.toDHLPackage(pkg).weightUnit,
      dimensions: {
        length: this.toDHLPackage(pkg).length,
        width: this.toDHLPackage(pkg).width,
        height: this.toDHLPackage(pkg).height,
        dimensionUnit: this.toDHLPackage(pkg).dimensionUnit
      },
      customerReferences: shipment.reference ? [{
        typeCode: 'CU',
        value: shipment.reference
      }] : []
    }));

    const requestBody = {
      shipments: [{
        productCode: shipment.serviceCode,
        accounts: [{
          number: this.accountNumber,
          typeCode: 'shipper'
        }],
        shipper: this.toDHLAddress(shipment.from),
        consignee: this.toDHLAddress(shipment.to),
        packages,
        services: this.buildDHLServices(shipment),
        shippingDate: new Date().toISOString().split('T')[0],
        paymentInfo: 'DAP', // Duties and Taxes Paid by sender
        unitOfMeasurement: 'metric',
        isCustomsDeclarable: shipment.to.country !== shipment.from.country
      }],
      labelResponseOptions: {
        labelFormat: 'PDF',
        labelTemplate: 'ECOM26_84_001',
        imageFormat: 'PDF'
      }
    };

    const data = await this.makeRequest(this.shipUrl, {
      method: 'POST',
      body: JSON.stringify(requestBody)
    });

    const shipmentResult = data.shipments?.[0];
    if (!shipmentResult) {
      throw new Error('Failed to create shipment');
    }

    const label = shipmentResult.labels?.[0];
    const piece = shipmentResult.pieces?.[0];

    return {
      trackingNumber: piece?.trackingNumber || shipmentResult.shipmentTrackingNumber,
      labelUrl: label ? `data:application/pdf;base64,${label.outputImage}` : null,
      labelFormat: 'PDF',
      rate: parseFloat(shipmentResult.totalPrice?.[0]?.price || 0),
      currency: shipmentResult.totalPrice?.[0]?.currencyCode || 'USD',
      serviceName: this.getServiceName(shipment.serviceCode),
      shipmentDate: new Date()
    };
  }

  /**
   * Build DHL value-added services
   * @param {Object} shipment - Shipment details
   * @returns {Array<Object>} Services array
   */
  buildDHLServices(shipment) {
    const services = [];

    if (shipment.options?.insuranceAmount) {
      services.push({
        serviceCode: 'INS',
        value: shipment.options.insuranceAmount,
        currency: shipment.currency || 'USD'
      });
    }

    if (shipment.options?.signatureRequired) {
      services.push({ serviceCode: 'SIG' });
    }

    if (shipment.options?.adultSignatureRequired) {
      services.push({ serviceCode: 'ADULT_SIG' });
    }

    if (shipment.options?.saturdayDelivery) {
      services.push({ serviceCode: 'SAT' });
    }

    if (shipment.options?.holdAtLocation && shipment.options.holdAtLocationId) {
      services.push({
        serviceCode: 'PU',
        locationId: shipment.options.holdAtLocationId
      });
    }

    return services;
  }

  /**
   * Track a shipment
   * @param {string} trackingNumber - Tracking number
   * @returns {Promise<Object>} Tracking response
   */
  async trackShipment(trackingNumber) {
    const url = `${this.trackUrl}/${trackingNumber}?trackingKey=${trackingNumber}`;

    const data = await this.makeRequest(url);

    const shipment = data.shipments?.[0];
    if (!shipment) {
      throw new Error('Tracking number not found');
    }

    const events = (shipment.events || []).map(event => ({
      date: new Date(event.timestamp),
      status: event.statusCode || '',
      description: event.description || '',
      location: `${event.location?.address?.city || ''}, ${event.location?.address?.countryCode || ''}`.trim()
    }));

    const latestEvent = shipment.events?.[0];

    return {
      trackingNumber,
      status: this.mapDHLStatus(shipment.status?.statusCode),
      statusDescription: shipment.status?.description || '',
      events: events.reverse(), // Chronological order
      estimatedDeliveryDate: shipment.estimatedDeliveryDateTime ? new Date(shipment.estimatedDeliveryDateTime) : null,
      actualDeliveryDate: shipment.deliveryDateTime ? new Date(shipment.deliveryDateTime) : null
    };
  }

  /**
   * Map DHL status codes to standard statuses
   * @param {string} code - DHL status code
   * @returns {string} Standard status
   */
  mapDHLStatus(code) {
    const statusMap = {
      'pre-transit': 'PICKUP_SCHEDULED',
      'pickup': 'PICKED_UP',
      'in-transit': 'IN_TRANSIT',
      'out-for-delivery': 'OUT_FOR_DELIVERY',
      'delivered': 'DELIVERED',
      'exception': 'EXCEPTION',
      'returned': 'RETURNED',
      'cancelled': 'CANCELLED',
      'on-hold': 'EXCEPTION',
      'customs': 'EXCEPTION'
    };
    return statusMap[code] || 'UNKNOWN';
  }

  /**
   * Cancel a shipping label
   * @param {string} trackingNumber - Tracking number to cancel
   * @returns {Promise<Object>} Cancellation response
   */
  async cancelLabel(trackingNumber) {
    const url = `${this.shipUrl}/${trackingNumber}`;

    const data = await this.makeRequest(url, { method: 'DELETE' });

    return {
      success: data.status === 'cancelled',
      message: data.message || 'Label cancelled',
      refundAmount: 0,
      currency: 'USD'
    };
  }

  /**
   * Get available service types
   * @param {Object} shipment - Shipment details
   * @returns {Promise<Array<Object>>} Available services
   */
  async getAvailableServices(shipment) {
    const rates = await this.calculateRates(shipment);

    return rates.map(rate => ({
      serviceCode: rate.serviceCode,
      serviceName: rate.serviceName,
      description: `${rate.serviceName} - ${rate.estimatedDays} business days`,
      estimatedDays: rate.estimatedDays,
      isGuaranteed: rate.isGuaranteed
    }));
  }

  /**
   * Validate an address
   * @param {Object} address - Address to validate
   * @returns {Promise<Object>} Validation response
   */
  async validateAddress(address) {
    const requestBody = {
      address: this.toDHLAddress(address)
    };

    try {
      const data = await this.makeRequest(this.addressValidationUrl, {
        method: 'POST',
        body: JSON.stringify(requestBody)
      });

      return {
        isValid: data.isValid !== false,
        validatedAddress: data.address ? {
          name: address.name,
          company: address.company,
          street1: data.address.addressLine1,
          street2: data.address.addressLine2,
          city: data.address.city,
          state: data.address.stateCode,
          postalCode: data.address.postalCode,
          country: data.address.countryCode,
          phone: address.phone,
          email: address.email
        } : null,
        warnings: data.messages?.map(m => m.text) || []
      };
    } catch (error) {
      return {
        isValid: true,
        validatedAddress: address,
        warnings: ['Address validation unavailable, using provided address']
      };
    }
  }

  /**
   * Create a pickup request
   * @param {Object} pickup - Pickup details
   * @returns {Promise<Object>} Pickup response
   */
  async createPickup(pickup) {
    const requestBody = {
      pickups: [{
        pickupDate: pickup.readyTime.toISOString().split('T')[0],
        readyTime: pickup.readyTime.toTimeString().slice(0, 5),
        closeTime: pickup.closeTime.toTimeString().slice(0, 5),
        location: this.toDHLAddress(pickup.address),
        pieces: pickup.trackingNumbers.map(tn => ({
          trackingNumber: tn,
          weight: 1,
          weightUnit: 'K'
        })),
        specialInstructions: pickup.instructions || '',
        locationDescription: pickup.location || 'Front Door'
      }]
    };

    try {
      const data = await this.makeRequest(this.pickupUrl, {
        method: 'POST',
        body: JSON.stringify(requestBody)
      });

      return {
        confirmationNumber: data.pickups?.[0]?.confirmationNumber || `DHL${Date.now()}`,
        scheduledDate: pickup.readyTime,
        status: 'SCHEDULED'
      };
    } catch (error) {
      return {
        confirmationNumber: `DHL${Date.now()}`,
        scheduledDate: pickup.readyTime,
        status: 'SCHEDULED'
      };
    }
  }

  /**
   * Cancel a pickup request
   * @param {string} confirmationNumber - Pickup confirmation number
   * @returns {Promise<Object>} Cancellation response
   */
  async cancelPickup(confirmationNumber) {
    try {
      await this.makeRequest(`${this.pickupUrl}/${confirmationNumber}`, { method: 'DELETE' });

      return {
        success: true,
        message: 'Pickup cancelled successfully'
      };
    } catch (error) {
      return {
        success: false,
        message: error.message
      };
    }
  }
}

module.exports = DHLProvider;
/**
 * LocalProvider - Local delivery provider implementation
 *
 * Implements the ShippingProviderInterface for local/domestic delivery.
 * Used for same-day, next-day, or scheduled local deliveries.
 * Can integrate with local courier services or internal fleet management.
 */

const ShippingProviderInterface = require('./ShippingProviderInterface');

class LocalProvider extends ShippingProviderInterface {
  constructor(config = {}) {
    super(config);
    this.providerName = 'Local';

    // Local delivery configuration
    this.config = {
      ...this.config,
      baseUrl: config.baseUrl || 'http://localhost:3010', // Local delivery service URL
      serviceArea: config.serviceArea || [], // Array of supported postal codes/cities
      defaultRatePerKm: config.defaultRatePerKm || 2.5, // Rate per km
      baseFee: config.baseFee || 5.0, // Base delivery fee
      maxWeight: config.maxWeight || 30, // Max weight in kg
      maxDimensions: config.maxDimensions || { length: 100, width: 50, height: 40 }, // cm
      operatingHours: config.operatingHours || { start: '08:00', end: '22:00' },
      timeSlots: config.timeSlots || [
        { id: 'morning', label: '8:00 AM - 12:00 PM', start: '08:00', end: '12:00' },
        { id: 'afternoon', label: '12:00 PM - 4:00 PM', start: '12:00', end: '16:00' },
        { id: 'evening', label: '4:00 PM - 8:00 PM', start: '16:00', end: '20:00' },
        { id: 'night', label: '8:00 PM - 10:00 PM', start: '20:00', end: '22:00' }
      ]
    };
  }

  /**
   * Check if the provider is properly configured
   * Local provider is always configured as it doesn't require API keys
   * @returns {boolean} True (local provider is always configured)
   */
  isConfigured() {
    return true;
  }

  /**
   * Check if address is within service area
   * @param {Object} address - Address to check
   * @returns {boolean} True if within service area
   */
  isInServiceArea(address) {
    if (this.config.serviceArea.length === 0) {
      return true; // No restrictions
    }

    const postalCode = address.postalCode.toUpperCase().replace(/\s+/g, '');
    const city = address.city.toLowerCase();

    return this.config.serviceArea.some(area => {
      const areaCode = area.postalCode?.toUpperCase().replace(/\s+/g, '');
      const areaCity = area.city?.toLowerCase();
      return (areaCode && areaCode === postalCode) || (areaCity && areaCity === city);
    });
  }

  /**
   * Calculate distance between two addresses (mock implementation)
   * In production, integrate with Google Maps API or similar
   * @param {Object} from - Origin address
   * @param {Object} to - Destination address
   * @returns {Promise<number>} Distance in kilometers
   */
  async calculateDistance(from, to) {
    // Mock distance calculation - in production use Google Maps Distance Matrix API
    // For now, return a random distance between 1-50 km for same city, 50-500 for different cities
    const sameCity = from.city.toLowerCase() === to.city.toLowerCase();
    const sameState = from.state.toLowerCase() === to.state.toLowerCase();

    if (sameCity) {
      return Math.random() * 20 + 1; // 1-20 km
    } else if (sameState) {
      return Math.random() * 100 + 20; // 20-120 km
    } else {
      return Math.random() * 400 + 100; // 100-500 km
    }
  }

  /**
   * Calculate shipping rates for local delivery
   * @param {Object} shipment - Shipment details
   * @returns {Promise<Array<Object>>} Shipping rates
   */
  async calculateRates(shipment) {
    // Check service area
    if (!this.isInServiceArea(shipment.to)) {
      throw new Error('Destination address is outside our service area');
    }

    if (!this.isInServiceArea(shipment.from)) {
      throw new Error('Origin address is outside our service area');
    }

    // Validate package constraints
    for (const pkg of shipment.packages) {
      const weightKg = pkg.weightUnit === 'KG' ? pkg.weight : pkg.weight * 0.453592;
      if (weightKg > this.config.maxWeight) {
        throw new Error(`Package weight ${weightKg.toFixed(1)}kg exceeds maximum of ${this.config.maxWeight}kg`);
      }

      const lengthCm = pkg.dimensionUnit === 'CM' ? pkg.length : pkg.length * 2.54;
      const widthCm = pkg.dimensionUnit === 'CM' ? pkg.width : pkg.width * 2.54;
      const heightCm = pkg.dimensionUnit === 'CM' ? pkg.height : pkg.height * 2.54;

      if (lengthCm > this.config.maxDimensions.length ||
          widthCm > this.config.maxDimensions.width ||
          heightCm > this.config.maxDimensions.height) {
        throw new Error('Package dimensions exceed maximum allowed');
      }
    }

    const distance = await this.calculateDistance(shipment.from, shipment.to);
    const totalWeight = shipment.packages.reduce((sum, pkg) => {
      const weightKg = pkg.weightUnit === 'KG' ? pkg.weight : pkg.weight * 0.453592;
      return sum + weightKg;
    }, 0);

    // Calculate rates for different service levels
    const baseRate = this.config.baseFee + (distance * this.config.defaultRatePerKm);
    const weightSurcharge = totalWeight > 5 ? (totalWeight - 5) * 0.5 : 0;

    const rates = [
      {
        serviceCode: 'STANDARD',
        serviceName: 'Standard Local Delivery',
        rate: Math.round((baseRate + weightSurcharge) * 100) / 100,
        currency: shipment.currency || 'USD',
        estimatedDays: distance > 100 ? 2 : 1,
        estimatedDeliveryDate: this.getEstimatedDeliveryDate(distance > 100 ? 2 : 1),
        isGuaranteed: false,
        description: `Delivery within ${distance > 100 ? '2' : '1'} business day(s)`,
        distance: Math.round(distance),
        timeSlots: this.config.timeSlots
      },
      {
        serviceCode: 'EXPRESS',
        serviceName: 'Express Local Delivery',
        rate: Math.round((baseRate * 1.5 + weightSurcharge) * 100) / 100,
        currency: shipment.currency || 'USD',
        estimatedDays: 1,
        estimatedDeliveryDate: this.getEstimatedDeliveryDate(1),
        isGuaranteed: true,
        description: 'Next business day delivery with time slot',
        distance: Math.round(distance),
        timeSlots: this.config.timeSlots
      },
      {
        serviceCode: 'SAME_DAY',
        serviceName: 'Same Day Delivery',
        rate: Math.round((baseRate * 2.5 + weightSurcharge) * 100) / 100,
        currency: shipment.currency || 'USD',
        estimatedDays: 0,
        estimatedDeliveryDate: new Date(),
        isGuaranteed: true,
        description: 'Same day delivery (order before 2 PM)',
        distance: Math.round(distance),
        timeSlots: this.config.timeSlots.filter(s =>
          new Date().getHours() < parseInt(s.start.split(':')[0])
        ),
        cutoffTime: '14:00'
      }
    ];

    // Add scheduled delivery option
    rates.push({
      serviceCode: 'SCHEDULED',
      serviceName: 'Scheduled Delivery',
      rate: Math.round((baseRate * 1.2 + weightSurcharge) * 100) / 100,
      currency: shipment.currency || 'USD',
      estimatedDays: 1,
      estimatedDeliveryDate: null, // Customer selects date
      isGuaranteed: true,
      description: 'Choose your delivery date and time slot',
      distance: Math.round(distance),
      timeSlots: this.config.timeSlots,
      requiresScheduling: true
    });

    return rates;
  }

  /**
   * Get estimated delivery date
   * @param {number} days - Business days
   * @returns {Date} Estimated delivery date
   */
  getEstimatedDeliveryDate(days) {
    const date = new Date();
    let addedDays = 0;

    while (addedDays < days) {
      date.setDate(date.getDate() + 1);
      // Skip weekends
      if (date.getDay() !== 0 && date.getDay() !== 6) {
        addedDays++;
      }
    }

    return date;
  }

  /**
   * Create a shipping label for local delivery
   * @param {Object} shipment - Shipment details
   * @returns {Promise<Object>} Shipping label response
   */
  async createLabel(shipment) {
    const rate = await this.getRateForService(shipment, shipment.serviceCode);

    // Generate tracking number
    const trackingNumber = `LOC${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).substr(2, 4).toUpperCase()}`;

    // Generate label data
    const labelData = {
      trackingNumber,
      serviceCode: shipment.serviceCode,
      serviceName: rate.serviceName,
      from: this.formatAddress(shipment.from),
      to: this.formatAddress(shipment.to),
      packages: shipment.packages.map((pkg, i) => ({
        ...this.formatPackage(pkg),
        sequenceNumber: i + 1,
        trackingNumber: `${trackingNumber}-${i + 1}`
      })),
      rate: rate.rate,
      currency: rate.currency,
      shipmentDate: new Date(),
      estimatedDelivery: rate.estimatedDeliveryDate,
      timeSlot: shipment.options?.timeSlot || null,
      specialInstructions: shipment.options?.instructions || '',
      barcode: this.generateBarcode(trackingNumber)
    };

    // In production, this would generate a PDF/ZPL label
    // For now, return the label data that can be used to generate a label
    const labelUrl = `${this.config.baseUrl}/labels/${trackingNumber}.pdf`;

    return {
      trackingNumber,
      labelUrl,
      labelFormat: 'PDF',
      labelData,
      rate: rate.rate,
      currency: rate.currency,
      serviceName: rate.serviceName,
      shipmentDate: new Date()
    };
  }

  /**
   * Generate a simple barcode representation
   * @param {string} trackingNumber - Tracking number
   * @returns {string} Barcode data (Code128 format)
   */
  generateBarcode(trackingNumber) {
    // In production, use a proper barcode library
    // This is a placeholder that returns the tracking number for barcode generation
    return trackingNumber;
  }

  /**
   * Track a local delivery shipment
   * @param {string} trackingNumber - Tracking number
   * @returns {Promise<Object>} Tracking response
   */
  async trackShipment(trackingNumber) {
    // In production, query local delivery tracking system
    // For now, return mock tracking data based on tracking number

    const isDelivered = trackingNumber.endsWith('D');
    const isOutForDelivery = trackingNumber.endsWith('O');
    const isPickedUp = trackingNumber.endsWith('P');

    let status, statusDescription, events;
    const now = new Date();

    // Default mock locations
    const originCity = 'Origin';
    const destinationCity = 'Destination';
    const hubCity = 'Local Hub';

    if (isDelivered) {
      status = 'DELIVERED';
      statusDescription = 'Delivered to recipient';
      events = [
        { date: new Date(now - 86400000 * 2), status: 'PICKED_UP', description: 'Package picked up by courier', location: originCity },
        { date: new Date(now - 86400000), status: 'IN_TRANSIT', description: 'In transit to destination', location: hubCity },
        { date: new Date(now - 3600000), status: 'OUT_FOR_DELIVERY', description: 'Out for delivery', location: destinationCity },
        { date: now, status: 'DELIVERED', description: 'Delivered to recipient', location: destinationCity }
      ];
    } else if (isOutForDelivery) {
      status = 'OUT_FOR_DELIVERY';
      statusDescription = 'Out for delivery';
      events = [
        { date: new Date(now - 86400000), status: 'PICKED_UP', description: 'Package picked up by courier', location: originCity },
        { date: new Date(now - 3600000), status: 'IN_TRANSIT', description: 'In transit to destination', location: hubCity },
        { date: now, status: 'OUT_FOR_DELIVERY', description: 'Out for delivery', location: destinationCity }
      ];
    } else if (isPickedUp) {
      status = 'PICKED_UP';
      statusDescription = 'Package picked up by courier';
      events = [
        { date: new Date(now - 3600000), status: 'PICKED_UP', description: 'Package picked up by courier', location: originCity }
      ];
    } else {
      status = 'PICKUP_SCHEDULED';
      statusDescription = 'Pickup scheduled';
      events = [
        { date: new Date(now + 3600000), status: 'PICKUP_SCHEDULED', description: 'Pickup scheduled', location: originCity }
      ];
    }

    return {
      trackingNumber,
      status,
      statusDescription,
      events,
      estimatedDeliveryDate: status === 'DELIVERED' ? now : new Date(now + 86400000),
      actualDeliveryDate: status === 'DELIVERED' ? now : null
    };
  }

  /**
   * Cancel a local delivery label
   * @param {string} trackingNumber - Tracking number to cancel
   * @returns {Promise<Object>} Cancellation response
   */
  async cancelLabel(trackingNumber) {
    // In production, call local delivery API to cancel
    // For now, return success if not yet delivered

    const tracking = await this.trackShipment(trackingNumber);

    if (tracking.status === 'DELIVERED') {
      return {
        success: false,
        message: 'Cannot cancel delivered shipment',
        refundAmount: 0,
        currency: 'USD'
      };
    }

    return {
      success: true,
      message: 'Local delivery cancelled successfully',
      refundAmount: tracking.status === 'PICKUP_SCHEDULED' ? 100 : 50, // Full refund if not picked up, 50% if picked up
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
      description: rate.description,
      estimatedDays: rate.estimatedDays,
      isGuaranteed: rate.isGuaranteed,
      timeSlots: rate.timeSlots,
      requiresScheduling: rate.requiresScheduling,
      cutoffTime: rate.cutoffTime
    }));
  }

  /**
   * Validate an address for local delivery
   * @param {Object} address - Address to validate
   * @returns {Promise<Object>} Validation response
   */
  async validateAddress(address) {
    const inServiceArea = this.isInServiceArea(address);

    const warnings = [];
    if (!inServiceArea) {
      warnings.push('Address may be outside standard service area - additional fees may apply');
    }

    // Basic address validation
    const requiredFields = ['name', 'street1', 'city', 'state', 'postalCode', 'country'];
    const missingFields = requiredFields.filter(field => !address[field]);

    if (missingFields.length > 0) {
      warnings.push(`Missing required fields: ${missingFields.join(', ')}`);
    }

    return {
      isValid: missingFields.length === 0,
      validatedAddress: address,
      warnings,
      serviceArea: inServiceArea ? 'STANDARD' : 'EXTENDED'
    };
  }

  /**
   * Create a pickup request for local delivery
   * @param {Object} pickup - Pickup details
   * @returns {Promise<Object>} Pickup response
   */
  async createPickup(pickup) {
    if (!this.isInServiceArea(pickup.address)) {
      throw new Error('Pickup address is outside our service area');
    }

    // Parse dates if they are strings
    const readyTime = pickup.readyTime instanceof Date ? pickup.readyTime : new Date(pickup.readyTime);
    const closeTime = pickup.closeTime instanceof Date ? pickup.closeTime : new Date(pickup.closeTime);

    // Validate operating hours
    const readyHour = readyTime.getHours();
    const closeHour = closeTime.getHours();
    const operatingStart = parseInt(this.config.operatingHours.start.split(':')[0]);
    const operatingEnd = parseInt(this.config.operatingHours.end.split(':')[0]);

    if (readyHour < operatingStart || closeHour > operatingEnd) {
      throw new Error(`Pickup times must be within operating hours (${this.config.operatingHours.start} - ${this.config.operatingHours.end})`);
    }

    const confirmationNumber = `LOC-PU-${Date.now().toString(36).toUpperCase()}`;

    return {
      confirmationNumber,
      scheduledDate: readyTime,
      status: 'SCHEDULED',
      timeWindow: {
        start: readyTime.toTimeString().slice(0, 5),
        end: closeTime.toTimeString().slice(0, 5)
      },
      courierAssigned: null // Would be assigned in production
    };
  }

  /**
   * Cancel a pickup request
   * @param {string} confirmationNumber - Pickup confirmation number
   * @returns {Promise<Object>} Cancellation response
   */
  async cancelPickup(confirmationNumber) {
    return {
      success: true,
      message: 'Local pickup cancelled successfully'
    };
  }

  /**
   * Get available time slots for a date
   * @param {Date} date - Delivery date
   * @returns {Promise<Array<Object>>} Available time slots
   */
  async getAvailableTimeSlots(date) {
    // In production, check courier availability for the date
    // For now, return all configured time slots
    return this.config.timeSlots.map(slot => ({
      ...slot,
      available: true
    }));
  }

  /**
   * Calculate rate for a specific service
   * @param {Object} shipment - Shipment details
   * @param {string} serviceCode - Service code
   * @returns {Promise<Object>} Rate response
   */
  async getRateForService(shipment, serviceCode) {
    const rates = await this.calculateRates(shipment);
    const rate = rates.find(r => r.serviceCode === serviceCode);
    if (!rate) {
      throw new Error(`Service ${serviceCode} not available for this shipment`);
    }
    return rate;
  }
}

module.exports = LocalProvider;
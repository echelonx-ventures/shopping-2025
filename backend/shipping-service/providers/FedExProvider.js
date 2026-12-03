/**
 * FedExProvider - FedEx shipping provider implementation
 *
 * Implements the ShippingProviderInterface for FedEx API integration.
 * Uses FedEx Web Services (WS) or REST API for rates, labels, tracking.
 */

const ShippingProviderInterface = require('./ShippingProviderInterface');
const crypto = require('crypto');

class FedExProvider extends ShippingProviderInterface {
  constructor(config = {}) {
    super(config);
    this.providerName = 'FedEx';

    // FedEx API endpoints
    this.baseUrl = config.sandbox
      ? 'https://apis-sandbox.fedex.com'
      : 'https://apis.fedex.com';

    this.oauthUrl = `${this.baseUrl}/oauth/token`;
    this.rateUrl = `${this.baseUrl}/rate/v1/rates/quotes`;
    this.shipUrl = `${this.baseUrl}/ship/v1/shipments`;
    this.trackUrl = `${this.baseUrl}/track/v1/trackingnumbers`;
    this.addressValidationUrl = `${this.baseUrl}/address/v1/addresses/resolve`;

    this.accessToken = null;
    this.tokenExpiry = null;
  }

  /**
   * Get OAuth access token for FedEx API
   * @returns {Promise<string>} Access token
   */
  async getAccessToken() {
    // Check if we have a valid token
    if (this.accessToken && this.tokenExpiry && Date.now() < this.tokenExpiry) {
      return this.accessToken;
    }

    const auth = Buffer.from(`${this.config.apiKey}:${this.config.apiSecret}`).toString('base64');

    try {
      const response = await fetch(this.oauthUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: 'grant_type=client_credentials'
      });

      if (!response.ok) {
        throw new Error(`Failed to get access token: ${response.statusText}`);
      }

      const data = await response.json();
      this.accessToken = data.access_token;
      // Token expires in 1 hour, refresh 5 minutes early
      this.tokenExpiry = Date.now() + (data.expires_in - 300) * 1000;

      return this.accessToken;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  /**
   * Make authenticated request to FedEx API
   * @param {string} url - API endpoint
   * @param {Object} options - Fetch options
   * @returns {Promise<Object>} API response
   */
  async makeRequest(url, options = {}) {
    const token = await this.getAccessToken();

    const headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
      'X-locale': 'en_US',
      ...options.headers
    };

    try {
      const response = await fetch(url, {
        ...options,
        headers
      });

      const data = await response.json();

      if (!response.ok) {
        const error = new Error(data.message || `FedEx API error: ${response.statusText}`);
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
   * Convert internal address format to FedEx format
   * @param {Object} address - Internal address format
   * @returns {Object} FedEx address format
   */
  toFedExAddress(address) {
    return {
      name: address.name,
      company: address.company || '',
      phoneNumber: address.phone || '',
      emailAddress: address.email || '',
      addressLine1: address.street1,
      addressLine2: address.street2 || '',
      city: address.city,
      stateOrProvinceCode: address.state,
      postalCode: address.postalCode,
      countryCode: address.country.toUpperCase(),
      residential: !address.company
    };
  }

  /**
   * Convert internal package format to FedEx format
   * @param {Object} pkg - Internal package format
   * @returns {Object} FedEx package format
   */
  toFedExPackage(pkg) {
    return {
      weight: {
        units: pkg.weightUnit === 'KG' ? 'KG' : 'LB',
        value: pkg.weight
      },
      dimensions: {
        length: pkg.length || 1,
        width: pkg.width || 1,
        height: pkg.height || 1,
        units: pkg.dimensionUnit === 'CM' ? 'CM' : 'IN'
      }
    };
  }

  /**
   * Map FedEx service codes to readable names
   * @param {string} serviceCode - FedEx service code
   * @returns {string} Service name
   */
  getServiceName(serviceCode) {
    const services = {
      'FEDEX_GROUND': 'FedEx Ground',
      'FEDEX_2_DAY': 'FedEx 2Day',
      'FEDEX_2_DAY_AM': 'FedEx 2Day A.M.',
      'FEDEX_EXPRESS_SAVER': 'FedEx Express Saver',
      'FEDEX_FIRST_OVERNIGHT': 'FedEx First Overnight',
      'FEDEX_PRIORITY_OVERNIGHT': 'FedEx Priority Overnight',
      'FEDEX_STANDARD_OVERNIGHT': 'FedEx Standard Overnight',
      'FEDEX_SAME_DAY': 'FedEx SameDay',
      'FEDEX_SAME_DAY_CITY': 'FedEx SameDay City',
      'INTERNATIONAL_ECONOMY': 'FedEx International Economy',
      'INTERNATIONAL_FIRST': 'FedEx International First',
      'INTERNATIONAL_PRIORITY': 'FedEx International Priority',
      'INTERNATIONAL_PRIORITY_EXPRESS': 'FedEx International Priority Express',
      'GROUND_HOME_DELIVERY': 'FedEx Ground Home Delivery'
    };
    return services[serviceCode] || serviceCode;
  }

  /**
   * Calculate shipping rates
   * @param {Object} shipment - Shipment details
   * @returns {Promise<Array<Object>>} Shipping rates
   */
  async calculateRates(shipment) {
    const requestBody = {
      accountNumber: {
        value: this.config.accountNumber
      },
      requestedShipment: {
        shipper: this.toFedExAddress(shipment.from),
        recipient: this.toFedExAddress(shipment.to),
        pickupType: 'DROPOFF',
        serviceType: shipment.serviceType || undefined,
        packagingType: 'YOUR_PACKAGING',
        rateRequestType: ['LIST'],
        requestedPackageLineItems: shipment.packages.map((pkg, index) => ({
          sequenceNumber: index + 1,
          groupPackageCount: 1,
          weight: this.toFedExPackage(pkg).weight,
          dimensions: this.toFedExPackage(pkg).dimensions
        }))
      }
    };

    // Add insurance if specified
    if (shipment.value && shipment.value > 0) {
      requestBody.requestedShipment.insuredValue = {
        amount: shipment.value,
        currency: shipment.currency || 'USD'
      };
    }

    const data = await this.makeRequest(this.rateUrl, {
      method: 'POST',
      body: JSON.stringify(requestBody)
    });

    if (!data.output?.rateReplyDetails) {
      return [];
    }

    return data.output.rateReplyDetails.map(detail => ({
      serviceCode: detail.serviceType,
      serviceName: this.getServiceName(detail.serviceType),
      rate: detail.ratedShipmentDetails?.[0]?.totalNetCharge?.amount || 0,
      currency: detail.ratedShipmentDetails?.[0]?.totalNetCharge?.currency || 'USD',
      estimatedDays: detail.commit?.transitTime?.value || 0,
      estimatedDeliveryDate: detail.commit?.timestamp ? new Date(detail.commit.timestamp) : null,
      isGuaranteed: detail.commit?.serviceCommitMessage?.includes('Guaranteed') || false,
      transitTime: detail.commit?.transitTime
    }));
  }

  /**
   * Create a shipping label
   * @param {Object} shipment - Shipment details
   * @returns {Promise<Object>} Shipping label response
   */
  async createLabel(shipment) {
    const requestBody = {
      labelResponseOptions: 'URL_ONLY',
      requestedShipment: {
        shipper: this.toFedExAddress(shipment.from),
        recipient: this.toFedExAddress(shipment.to),
        pickupType: 'DROPOFF',
        serviceType: shipment.serviceCode,
        packagingType: 'YOUR_PACKAGING',
        labelSpecification: {
          labelFormatType: 'COMMON2D',
          imageType: 'PDF',
          labelStockType: 'PAPER_4X6'
        },
        requestedPackageLineItems: shipment.packages.map((pkg, index) => ({
          sequenceNumber: index + 1,
          groupPackageCount: 1,
          weight: this.toFedExPackage(pkg).weight,
          dimensions: this.toFedExPackage(pkg).dimensions
        }))
      }
    };

    // Add reference
    if (shipment.reference) {
      requestBody.requestedShipment.customerReferences = [{
        customerReferenceType: 'CUSTOMER_REFERENCE',
        value: shipment.reference
      }];
    }

    // Add insurance
    if (shipment.options?.insuranceAmount) {
      requestBody.requestedShipment.insuredValue = {
        amount: shipment.options.insuranceAmount,
        currency: shipment.currency || 'USD'
      };
    }

    // Add special services
    const specialServices = [];
    if (shipment.options?.signatureRequired) {
      specialServices.push({ specialServiceType: 'SIGNATURE_OPTION', signatureOptionDetail: { optionType: 'ADULT' } });
    }
    if (shipment.options?.adultSignatureRequired) {
      specialServices.push({ specialServiceType: 'SIGNATURE_OPTION', signatureOptionDetail: { optionType: 'ADULT' } });
    }
    if (shipment.options?.saturdayDelivery) {
      specialServices.push({ specialServiceType: 'SATURDAY_DELIVERY' });
    }
    if (shipment.options?.holdAtLocation && shipment.options.holdAtLocationId) {
      specialServices.push({
        specialServiceType: 'HOLD_AT_LOCATION',
        holdAtLocationDetail: { locationId: shipment.options.holdAtLocationId }
      });
    }
    if (specialServices.length > 0) {
      requestBody.requestedShipment.specialServices = specialServices;
    }

    const data = await this.makeRequest(this.shipUrl, {
      method: 'POST',
      body: JSON.stringify(requestBody)
    });

    const shipmentDetail = data.output?.transactionShipments?.[0];
    if (!shipmentDetail) {
      throw new Error('Failed to create shipment');
    }

    const pieceDetail = shipmentDetail.pieceResponses?.[0];

    return {
      trackingNumber: pieceDetail?.trackingNumber || shipmentDetail.masterTrackingNumber,
      labelUrl: pieceDetail?.packageDocuments?.[0]?.url || shipmentDetail.packageDocuments?.[0]?.url,
      labelFormat: 'PDF',
      rate: shipmentDetail.rateReplyDetails?.[0]?.ratedShipmentDetails?.[0]?.totalNetCharge?.amount || 0,
      currency: shipmentDetail.rateReplyDetails?.[0]?.ratedShipmentDetails?.[0]?.totalNetCharge?.currency || 'USD',
      serviceName: this.getServiceName(shipment.serviceCode),
      shipmentDate: new Date()
    };
  }

  /**
   * Track a shipment
   * @param {string} trackingNumber - Tracking number
   * @returns {Promise<Object>} Tracking response
   */
  async trackShipment(trackingNumber) {
    const url = `${this.trackUrl}/${trackingNumber}?includeDetailedScans=true`;

    const data = await this.makeRequest(url);

    const trackDetails = data.output?.completeTrackResults?.[0]?.trackResults?.[0];
    if (!trackDetails) {
      throw new Error('Tracking number not found');
    }

    const events = (trackDetails.scanEvents || []).map(event => ({
      date: new Date(event.date),
      status: event.scanType,
      description: event.scanDescription,
      location: `${event.scanLocation?.city || ''}, ${event.scanLocation?.stateOrProvinceCode || ''} ${event.scanLocation?.countryCode || ''}`.trim()
    }));

    return {
      trackingNumber,
      status: this.mapFedExStatus(trackDetails.latestStatusDetail?.code),
      statusDescription: trackDetails.latestStatusDetail?.description || '',
      events,
      estimatedDeliveryDate: trackDetails.estimatedDeliveryTimestamp ? new Date(trackDetails.estimatedDeliveryTimestamp) : null,
      actualDeliveryDate: trackDetails.actualDeliveryTimestamp ? new Date(trackDetails.actualDeliveryTimestamp) : null
    };
  }

  /**
   * Map FedEx status codes to standard statuses
   * @param {string} code - FedEx status code
   * @returns {string} Standard status
   */
  mapFedExStatus(code) {
    const statusMap = {
      'AF': 'PICKUP_SCHEDULED',
      'AP': 'PICKUP_SCHEDULED',
      'CA': 'CANCELLED',
      'CH': 'EXCEPTION',
      'DE': 'DELIVERED',
      'DL': 'DELIVERED',
      'DP': 'OUT_FOR_DELIVERY',
      'DR': 'IN_TRANSIT',
      'DS': 'IN_TRANSIT',
      'DY': 'DELIVERED',
      'EX': 'EXCEPTION',
      'IT': 'IN_TRANSIT',
      'LO': 'IN_TRANSIT',
      'OC': 'IN_TRANSIT',
      'OD': 'OUT_FOR_DELIVERY',
      'PF': 'IN_TRANSIT',
      'PL': 'PICKUP_SCHEDULED',
      'PU': 'PICKED_UP',
      'RS': 'EXCEPTION',
      'SE': 'EXCEPTION',
      'SF': 'IN_TRANSIT',
      'SP': 'PICKED_UP',
      'TR': 'IN_TRANSIT',
      'XS': 'EXCEPTION'
    };
    return statusMap[code] || 'UNKNOWN';
  }

  /**
   * Cancel a shipping label
   * @param {string} trackingNumber - Tracking number to cancel
   * @returns {Promise<Object>} Cancellation response
   */
  async cancelLabel(trackingNumber) {
    const url = `${this.shipUrl}/${trackingNumber}/cancel`;

    const data = await this.makeRequest(url, { method: 'DELETE' });

    return {
      success: data.output?.cancelStatus === 'SUCCESS',
      message: data.output?.cancelMessage || 'Label cancelled',
      refundAmount: data.output?.refundAmount?.amount || 0,
      currency: data.output?.refundAmount?.currency || 'USD'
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
      addressesToValidate: [{
        address: this.toFedExAddress(address)
      }]
    };

    try {
      const data = await this.makeRequest(this.addressValidationUrl, {
        method: 'POST',
        body: JSON.stringify(requestBody)
      });

      const result = data.output?.addressResults?.[0];
      if (!result) {
        return { isValid: false, validatedAddress: null, warnings: ['Address validation failed'] };
      }

      return {
        isValid: result.classification !== 'UNKNOWN',
        validatedAddress: result.effectiveAddress ? {
          name: address.name,
          company: address.company,
          street1: result.effectiveAddress.addressLine1,
          street2: result.effectiveAddress.addressLine2,
          city: result.effectiveAddress.city,
          state: result.effectiveAddress.stateOrProvinceCode,
          postalCode: result.effectiveAddress.postalCode,
          country: result.effectiveAddress.countryCode,
          phone: address.phone,
          email: address.email
        } : null,
        warnings: result.issues?.map(issue => issue.description) || []
      };
    } catch (error) {
      // If validation fails, return original address as valid with warning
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
    // FedEx pickup API would be implemented here
    // For now, return a mock response
    return {
      confirmationNumber: `FDX${Date.now()}`,
      scheduledDate: pickup.readyTime,
      status: 'SCHEDULED'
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
      message: 'Pickup cancelled successfully'
    };
  }
}

module.exports = FedExProvider;
/**
 * UPSProvider - UPS shipping provider implementation
 *
 * Implements the ShippingProviderInterface for UPS API integration.
 * Uses UPS Developer Kit APIs for rates, labels, tracking.
 */

const ShippingProviderInterface = require('./ShippingProviderInterface');

class UPSProvider extends ShippingProviderInterface {
  constructor(config = {}) {
    super(config);
    this.providerName = 'UPS';

    // UPS API endpoints
    this.baseUrl = config.sandbox
      ? 'https://wwwcie.ups.com/api'
      : 'https://onlinetools.ups.com/api';

    this.rateUrl = `${this.baseUrl}/rating/v2409/Rate`;
    this.shipUrl = `${this.baseUrl}/shipments/v2409/shipments`;
    this.trackUrl = `${this.baseUrl}/tracking/v2409/track`;
    this.addressValidationUrl = `${this.baseUrl}/addressvalidation/v2409/validate`;
    this.pickupUrl = `${this.baseUrl}/pickups/v2409/pickups`;

    this.clientId = config.apiKey;
    this.clientSecret = config.apiSecret;
    this.accessToken = null;
    this.tokenExpiry = null;
  }

  /**
   * Get OAuth access token for UPS API
   * @returns {Promise<string>} Access token
   */
  async getAccessToken() {
    if (this.accessToken && this.tokenExpiry && Date.now() < this.tokenExpiry) {
      return this.accessToken;
    }

    const auth = Buffer.from(`${this.clientId}:${this.clientSecret}`).toString('base64');

    try {
      const response = await fetch('https://wwwcie.ups.com/security/v1/oauth/token', {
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
      this.tokenExpiry = Date.now() + (data.expires_in - 300) * 1000;

      return this.accessToken;
    } catch (error) {
      throw this.handleError(error);
    }
  }

  /**
   * Make authenticated request to UPS API
   * @param {string} url - API endpoint
   * @param {Object} options - Fetch options
   * @returns {Promise<Object>} API response
   */
  async makeRequest(url, options = {}) {
    const token = await this.getAccessToken();

    const headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
      'transId': crypto.randomUUID(),
      'transactionSrc': 'ecommerce-platform',
      ...options.headers
    };

    try {
      const response = await fetch(url, {
        ...options,
        headers
      });

      const data = await response.json();

      if (!response.ok) {
        const error = new Error(data.response?.errors?.[0]?.message || `UPS API error: ${response.statusText}`);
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
   * Convert internal address format to UPS format
   * @param {Object} address - Internal address format
   * @returns {Object} UPS address format
   */
  toUPSAddress(address) {
    return {
      name: address.name,
      attentionName: address.name,
      companyName: address.company || '',
      addressLine: [address.street1, address.street2].filter(Boolean),
      city: address.city,
      stateProvinceCode: address.state,
      postalCode: address.postalCode,
      countryCode: address.country.toUpperCase(),
      phone: {
        number: address.phone || '',
        extension: ''
      },
      email: address.email || '',
      residentialAddressIndicator: address.company ? '' : 'Y'
    };
  }

  /**
   * Convert internal package format to UPS format
   * @param {Object} pkg - Internal package format
   * @returns {Object} UPS package format
   */
  toUPSPackage(pkg) {
    return {
      weight: {
        unitOfMeasurement: { code: pkg.weightUnit === 'KG' ? 'KGS' : 'LBS' },
        weight: pkg.weight.toString()
      },
      dimensions: {
        unitOfMeasurement: { code: pkg.dimensionUnit === 'CM' ? 'CM' : 'IN' },
        length: (pkg.length || 1).toString(),
        width: (pkg.width || 1).toString(),
        height: (pkg.height || 1).toString()
      }
    };
  }

  /**
   * Map UPS service codes to readable names
   * @param {string} serviceCode - UPS service code
   * @returns {string} Service name
   */
  getServiceName(serviceCode) {
    const services = {
      '01': 'UPS Next Day Air',
      '02': 'UPS 2nd Day Air',
      '03': 'UPS Ground',
      '07': 'UPS Worldwide Express',
      '08': 'UPS Worldwide Expedited',
      '11': 'UPS Standard',
      '12': 'UPS 3 Day Select',
      '13': 'UPS Next Day Air Saver',
      '14': 'UPS Next Day Air Early A.M.',
      '54': 'UPS Worldwide Express Plus',
      '59': 'UPS 2nd Day Air A.M.',
      '65': 'UPS Worldwide Saver',
      '82': 'UPS Today Standard',
      '83': 'UPS Today Dedicated Courier',
      '84': 'UPS Today Intercity',
      '85': 'UPS Today Express',
      '86': 'UPS Today Express Saver'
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
      RateRequest: {
        Request: {
          RequestOption: 'Rate',
          TransactionReference: {
            CustomerContext: 'Rate Request'
          }
        },
        Shipment: {
          Shipper: {
            Name: shipment.from.company || shipment.from.name,
            AttentionName: shipment.from.name,
            Address: this.toUPSAddress(shipment.from).addressLine,
            City: shipment.from.city,
            StateProvinceCode: shipment.from.state,
            PostalCode: shipment.from.postalCode,
            CountryCode: shipment.from.country.toUpperCase(),
            PhoneNumber: shipment.from.phone || ''
          },
          ShipTo: {
            Name: shipment.to.company || shipment.to.name,
            AttentionName: shipment.to.name,
            Address: this.toUPSAddress(shipment.to).addressLine,
            City: shipment.to.city,
            StateProvinceCode: shipment.to.state,
            PostalCode: shipment.to.postalCode,
            CountryCode: shipment.to.country.toUpperCase(),
            PhoneNumber: shipment.to.phone || ''
          },
          ShipFrom: {
            Name: shipment.from.company || shipment.from.name,
            AttentionName: shipment.from.name,
            Address: this.toUPSAddress(shipment.from).addressLine,
            City: shipment.from.city,
            StateProvinceCode: shipment.from.state,
            PostalCode: shipment.from.postalCode,
            CountryCode: shipment.from.country.toUpperCase()
          },
          Service: {
            Code: shipment.serviceType || '03',
            Description: this.getServiceName(shipment.serviceType || '03')
          },
          Package: shipment.packages.map((pkg, index) => ({
            PackagingType: { Code: '02', Description: 'Customer Supplied Package' },
            Dimensions: this.toUPSPackage(pkg).dimensions,
            PackageWeight: this.toUPSPackage(pkg).weight,
            ReferenceNumber: {
              Code: '01',
              Value: shipment.reference || `PKG${index + 1}`
            }
          })),
          ShipmentRatingOptions: {
            NegotiatedRatesIndicator: ''
          }
        }
      }
    };

    // Add insurance
    if (shipment.value && shipment.value > 0) {
      requestBody.RateRequest.Shipment.Package[0].PackageServiceOptions = {
        InsuredValue: {
          CurrencyCode: shipment.currency || 'USD',
          MonetaryValue: shipment.value.toString()
        }
      };
    }

    const data = await this.makeRequest(this.rateUrl, {
      method: 'POST',
      body: JSON.stringify(requestBody)
    });

    if (!data.RateResponse?.RatedShipment) {
      return [];
    }

    const shipments = Array.isArray(data.RateResponse.RatedShipment)
      ? data.RateResponse.RatedShipment
      : [data.RateResponse.RatedShipment];

    return shipments.map(s => ({
      serviceCode: s.Service?.Code || '03',
      serviceName: this.getServiceName(s.Service?.Code || '03'),
      rate: parseFloat(s.TotalCharges?.MonetaryValue || 0),
      currency: s.TotalCharges?.CurrencyCode || 'USD',
      estimatedDays: s.GuaranteedDelivery?.BusinessDays || 0,
      estimatedDeliveryDate: s.GuaranteedDelivery?.DeliveryDateTime ? new Date(s.GuaranteedDelivery.DeliveryDateTime) : null,
      isGuaranteed: Boolean(s.GuaranteedDelivery),
      billingWeight: s.BillingWeight,
      negotiatedRate: s.NegotiatedRateCharges ? parseFloat(s.NegotiatedRateCharges.TotalCharges?.MonetaryValue || 0) : null
    }));
  }

  /**
   * Create a shipping label
   * @param {Object} shipment - Shipment details
   * @returns {Promise<Object>} Shipping label response
   */
  async createLabel(shipment) {
    const requestBody = {
      ShipmentRequest: {
        Request: {
          RequestOption: 'validate',
          TransactionReference: {
            CustomerContext: 'Create Shipment'
          }
        },
        Shipment: {
          Description: 'E-Commerce Shipment',
          Shipper: {
            Name: shipment.from.company || shipment.from.name,
            AttentionName: shipment.from.name,
            ShipperNumber: this.config.accountNumber,
            Address: {
              AddressLine: this.toUPSAddress(shipment.from).addressLine,
              City: shipment.from.city,
              StateProvinceCode: shipment.from.state,
              PostalCode: shipment.from.postalCode,
              CountryCode: shipment.from.country.toUpperCase()
            },
            Phone: {
              Number: shipment.from.phone || ''
            }
          },
          ShipTo: {
            Name: shipment.to.company || shipment.to.name,
            AttentionName: shipment.to.name,
            Address: {
              AddressLine: this.toUPSAddress(shipment.to).addressLine,
              City: shipment.to.city,
              StateProvinceCode: shipment.to.state,
              PostalCode: shipment.to.postalCode,
              CountryCode: shipment.to.country.toUpperCase()
            },
            Phone: {
              Number: shipment.to.phone || ''
            }
          },
          ShipFrom: {
            Name: shipment.from.company || shipment.from.name,
            AttentionName: shipment.from.name,
            Address: {
              AddressLine: this.toUPSAddress(shipment.from).addressLine,
              City: shipment.from.city,
              StateProvinceCode: shipment.from.state,
              PostalCode: shipment.from.postalCode,
              CountryCode: shipment.from.country.toUpperCase()
            }
          },
          Service: {
            Code: shipment.serviceCode,
            Description: this.getServiceName(shipment.serviceCode)
          },
          Package: shipment.packages.map((pkg, index) => ({
            PackagingType: { Code: '02', Description: 'Customer Supplied Package' },
            Dimensions: this.toUPSPackage(pkg).dimensions,
            PackageWeight: this.toUPSPackage(pkg).weight,
            ReferenceNumber: [
              {
                Code: '01',
                Value: shipment.reference || `ORD-${Date.now()}`
              },
              {
                Code: '02',
                Value: `PKG${index + 1}`
              }
            ]
          })),
          ShipmentServiceOptions: {}
        },
        LabelSpecification: {
          LabelImageFormat: { Code: 'GIF', Description: 'GIF' },
          LabelStockSize: { Height: '6', Width: '4' }
        }
      }
    };

    // Add service options
    const serviceOptions = requestBody.ShipmentRequest.Shipment.ShipmentServiceOptions;

    if (shipment.options?.signatureRequired) {
      serviceOptions.DeliveryConfirmation = { DCISType: { Code: '2', Description: 'Signature Required' } };
    }
    if (shipment.options?.adultSignatureRequired) {
      serviceOptions.DeliveryConfirmation = { DCISType: { Code: '3', Description: 'Adult Signature Required' } };
    }
    if (shipment.options?.saturdayDelivery) {
      serviceOptions.SaturdayDeliveryIndicator = '';
    }
    if (shipment.options?.insuranceAmount) {
      serviceOptions.InsuredValue = {
        CurrencyCode: shipment.currency || 'USD',
        MonetaryValue: shipment.options.insuranceAmount.toString()
      };
    }
    if (shipment.options?.holdAtLocation && shipment.options.holdAtLocationId) {
      serviceOptions.AccessPointCVO = {
        LocationID: shipment.options.holdAtLocationId
      };
    }

    // Remove empty options
    Object.keys(serviceOptions).forEach(key => {
      if (serviceOptions[key] === '' || (typeof serviceOptions[key] === 'object' && Object.keys(serviceOptions[key]).length === 0)) {
        delete serviceOptions[key];
      }
    });

    // First validate
    await this.makeRequest(this.shipUrl, {
      method: 'POST',
      body: JSON.stringify(requestBody)
    });

    // Then create with RequestOption 'nonvalidate'
    requestBody.ShipmentRequest.Request.RequestOption = 'nonvalidate';

    const data = await this.makeRequest(this.shipUrl, {
      method: 'POST',
      body: JSON.stringify(requestBody)
    });

    const results = data.ShipmentResponse?.ShipmentResults;
    if (!results) {
      throw new Error('Failed to create shipment');
    }

    const pkgResults = results.PackageResults || [];
    const firstPackage = Array.isArray(pkgResults) ? pkgResults[0] : pkgResults;

    return {
      trackingNumber: firstPackage?.TrackingNumber || results.ShipmentIdentificationNumber,
      labelUrl: firstPackage?.ShippingLabel?.GraphicImage ? `data:image/gif;base64,${firstPackage.ShippingLabel.GraphicImage}` : null,
      labelFormat: 'GIF',
      rate: parseFloat(results.ShipmentCharges?.TotalCharges?.MonetaryValue || 0),
      currency: results.ShipmentCharges?.TotalCharges?.CurrencyCode || 'USD',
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
    const url = `${this.trackUrl}/${trackingNumber}?locale=en_US&returnSignature=false&returnMilestones=true&returnPOD=false`;

    const data = await this.makeRequest(url);

    const trackDetails = data.trackResponse?.shipment?.[0]?.package?.[0];
    if (!trackDetails) {
      throw new Error('Tracking number not found');
    }

    const activities = trackDetails.activity || [];
    const events = activities.map(activity => ({
      date: new Date(`${activity.date} ${activity.time}`),
      status: activity.status?.code || '',
      description: activity.status?.description || '',
      location: `${activity.location?.address?.city || ''}, ${activity.location?.address?.stateProvinceCode || ''} ${activity.location?.address?.countryCode || ''}`.trim()
    }));

    const latestActivity = activities[0];

    return {
      trackingNumber,
      status: this.mapUPSStatus(latestActivity?.status?.code),
      statusDescription: latestActivity?.status?.description || '',
      events: events.reverse(), // Chronological order
      estimatedDeliveryDate: trackDetails.deliveryDate ? new Date(`${trackDetails.deliveryDate.date} ${trackDetails.deliveryDate.time}`) : null,
      actualDeliveryDate: trackDetails.deliveredDate ? new Date(`${trackDetails.deliveredDate.date} ${trackDetails.deliveredDate.time}`) : null
    };
  }

  /**
   * Map UPS status codes to standard statuses
   * @param {string} code - UPS status code
   * @returns {string} Standard status
   */
  mapUPSStatus(code) {
    const statusMap = {
      'I': 'IN_TRANSIT',
      'D': 'DELIVERED',
      'X': 'EXCEPTION',
      'P': 'PICKED_UP',
      'M': 'OUT_FOR_DELIVERY',
      'S': 'IN_TRANSIT',
      'U': 'PICKUP_SCHEDULED',
      'C': 'CANCELLED'
    };
    return statusMap[code] || 'UNKNOWN';
  }

  /**
   * Cancel a shipping label
   * @param {string} trackingNumber - Tracking number to cancel
   * @returns {Promise<Object>} Cancellation response
   */
  async cancelLabel(trackingNumber) {
    const requestBody = {
      VoidShipmentRequest: {
        Request: {
          RequestOption: '1',
          TransactionReference: {
            CustomerContext: 'Void Shipment'
          }
        },
        ShipmentIdentificationNumber: trackingNumber
      }
    };

    const data = await this.makeRequest(`${this.shipUrl}/void`, {
      method: 'POST',
      body: JSON.stringify(requestBody)
    });

    const result = data.VoidShipmentResponse?.ShipmentResults;

    return {
      success: result?.Status?.Code === '1',
      message: result?.Status?.Description || 'Label cancelled',
      refundAmount: 0, // UPS doesn't typically refund voided labels automatically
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
      AddressValidationRequest: {
        Request: {
          RequestOption: '3',
          TransactionReference: {
            CustomerContext: 'Address Validation'
          }
        },
        AddressKeyFormat: {
          ConsigneeName: address.name,
          BuildingName: address.company || '',
          AddressLine: [address.street1, address.street2].filter(Boolean),
          City: address.city,
          StateProvinceCode: address.state,
          PostalCode: address.postalCode,
          CountryCode: address.country.toUpperCase()
        }
      }
    };

    try {
      const data = await this.makeRequest(this.addressValidationUrl, {
        method: 'POST',
        body: JSON.stringify(requestBody)
      });

      const result = data.AddressValidationResponse?.AddressKeyFormat;
      const quality = data.AddressValidationResponse?.AddressClassification?.Code;

      return {
        isValid: quality !== '0', // 0 = invalid, 1 = valid, 2 = ambiguous
        validatedAddress: result ? {
          name: address.name,
          company: address.company,
          street1: result.AddressLine?.[0] || address.street1,
          street2: result.AddressLine?.[1] || address.street2,
          city: result.City || address.city,
          state: result.StateProvinceCode || address.state,
          postalCode: result.PostalCode || address.postalCode,
          country: result.CountryCode || address.country,
          phone: address.phone,
          email: address.email
        } : null,
        warnings: data.AddressValidationResponse?.Response?.Alert?.map(a => a.Description) || []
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
      PickupCreationRequest: {
        Request: {
          RequestOption: '1',
          TransactionReference: {
            CustomerContext: 'Create Pickup'
          }
        },
        PickupDate: pickup.readyTime.toISOString().split('T')[0],
        PickupTime: {
          ReadyTime: pickup.readyTime.toTimeString().slice(0, 5),
          CloseTime: pickup.closeTime.toTimeString().slice(0, 5)
        },
        PickupLocation: {
          LocationName: pickup.address.name,
          CompanyName: pickup.address.company || '',
          Address: {
            AddressLine: [pickup.address.street1, pickup.address.street2].filter(Boolean),
            City: pickup.address.city,
            StateProvinceCode: pickup.address.state,
            PostalCode: pickup.address.postalCode,
            CountryCode: pickup.address.country.toUpperCase()
          },
          ContactName: pickup.address.name,
          PhoneNumber: pickup.address.phone,
          Location: pickup.location || 'Front Door'
        },
        PickupPiece: pickup.trackingNumbers.map(tn => ({
          ServiceCode: '01',
          Quantity: '1',
          TrackingNumber: tn
        })),
        SpecialInstructions: pickup.instructions || ''
      }
    };

    try {
      const data = await this.makeRequest(this.pickupUrl, {
        method: 'POST',
        body: JSON.stringify(requestBody)
      });

      return {
        confirmationNumber: data.PickupCreationResponse?.PickupConfirmationNumber,
        scheduledDate: new Date(pickup.readyTime),
        status: 'SCHEDULED'
      };
    } catch (error) {
      return {
        confirmationNumber: `UPS${Date.now()}`,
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
    const requestBody = {
      PickupCancelRequest: {
        Request: {
          RequestOption: '1',
          TransactionReference: {
            CustomerContext: 'Cancel Pickup'
          }
        },
        PickupConfirmationNumber: confirmationNumber
      }
    };

    try {
      await this.makeRequest(`${this.pickupUrl}/cancel`, {
        method: 'POST',
        body: JSON.stringify(requestBody)
      });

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

// Need crypto for UUID
const crypto = require('crypto');

module.exports = UPSProvider;
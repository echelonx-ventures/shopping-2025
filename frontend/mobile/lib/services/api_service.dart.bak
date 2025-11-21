// lib/services/api_service.dart
import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

class ApiService {
  static const String baseUrl = 'https://api.easyshop.echelonxventures.org'; // Production API
  
  // Individual service endpoints
  static const String userServiceUrl = 'https://api.easyshop.echelonxventures.org/user';
  static const String productServiceUrl = 'https://api.easyshop.echelonxventures.org/product';
  static const String orderServiceUrl = 'https://api.easyshop.echelonxventures.org/order';
  static const String paymentServiceUrl = 'https://api.easyshop.echelonxventures.org/payment';
  static const String notificationServiceUrl = 'https://api.easyshop.echelonxventures.org/notification';
  static const String aiServiceUrl = 'https://api.easyshop.echelonxventures.org/ai';
  static const String adminSellerServiceUrl = 'https://api.easyshop.echelonxventures.org/admin';
  static const String reviewsServiceUrl = 'https://api.easyshop.echelonxventures.org/reviews';
  static const String currencyServiceUrl = 'https://api.easyshop.echelonxventures.org/currency';
  static const String languageServiceUrl = 'https://api.easyshop.echelonxventures.org/language';
  static const String loyaltyServiceUrl = 'https://api.easyshop.echelonxventures.org/loyalty';
  static const String configServiceUrl = 'https://api.easyshop.echelonxventures.org/config';

  // Get token from shared preferences
  static Future<String?> getToken() async {
    SharedPreferences prefs = await SharedPreferences.getInstance();
    return prefs.getString('token');
  }

  // User Registration
  static Future<Map<String, dynamic>> registerUser({
    required String email,
    required String password,
    required String firstName,
    required String lastName,
    String? phone,
  }) async {
    try {
      final response = await http.post(
        Uri.parse('$userServiceUrl/register'),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({
          'email': email,
          'password': password,
          'first_name': firstName,
          'last_name': lastName,
          'phone': phone,
        }),
      );

      final data = jsonDecode(response.body);

      if (response.statusCode == 201) {
        // Save token to shared preferences
        SharedPreferences prefs = await SharedPreferences.getInstance();
        await prefs.setString('token', data['token']);
        await prefs.setString('user', jsonEncode(data['user']));
        
        return {'success': true, 'data': data};
      } else {
        final errorData = jsonDecode(response.body);
        return {'success': false, 'error': errorData['message'] ?? 'Registration failed'};
      }
    } catch (e) {
      return {'success': false, 'error': e.toString()};
    }
  }

  // User Login
  static Future<Map<String, dynamic>> loginUser({
    required String email,
    required String password,
  }) async {
    try {
      final response = await http.post(
        Uri.parse('$userServiceUrl/login'),
        headers: {
          'Content-Type': 'application/json',
        },
        body: jsonEncode({
          'email': email,
          'password': password,
        }),
      );

      final data = jsonDecode(response.body);

      if (response.statusCode == 200) {
        // Save token to shared preferences
        SharedPreferences prefs = await SharedPreferences.getInstance();
        await prefs.setString('token', data['token']);
        await prefs.setString('user', jsonEncode(data['user']));
        
        return {'success': true, 'data': data};
      } else {
        final errorData = jsonDecode(response.body);
        return {'success': false, 'error': errorData['message'] ?? 'Login failed'};
      }
    } catch (e) {
      return {'success': false, 'error': e.toString()};
    }
  }

  // Get Products
  static Future<Map<String, dynamic>> getProducts({
    String? category,
    String? search,
    String sortBy = 'created_at',
    String order = 'DESC',
    int page = 1,
    int limit = 20,
    String? countryCode,
    String? currency,
  }) async {
    try {
      String url = '$productServiceUrl/?page=$page&limit=$limit&sort_by=$sortBy&order=$order';
      if (category != null) url += '&category_id=$category';
      if (search != null) url += '&search=$search';
      if (countryCode != null) url += '&country_code=$countryCode';
      if (currency != null) url += '&currency=$currency';

      final response = await http.get(Uri.parse(url));

      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        return {'success': true, 'data': data};
      } else {
        final errorData = jsonDecode(response.body);
        return {'success': false, 'error': errorData['message'] ?? 'Failed to load products'};
      }
    } catch (e) {
      return {'success': false, 'error': e.toString()};
    }
  }

  // Get Product by ID
  static Future<Map<String, dynamic>> getProductById(int id) async {
    try {
      final response = await http.get(Uri.parse('$productServiceUrl/$id'));

      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        return {'success': true, 'data': data};
      } else {
        final errorData = jsonDecode(response.body);
        return {'success': false, 'error': errorData['message'] ?? 'Failed to load product'};
      }
    } catch (e) {
      return {'success': false, 'error': e.toString()};
    }
  }

  // Get Featured Products
  static Future<Map<String, dynamic>> getFeaturedProducts() async {
    try {
      final response = await http.get(Uri.parse('$productServiceUrl/featured'));

      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        return {'success': true, 'data': data};
      } else {
        final errorData = jsonDecode(response.body);
        return {'success': false, 'error': errorData['message'] ?? 'Failed to load featured products'};
      }
    } catch (e) {
      return {'success': false, 'error': e.toString()};
    }
  }

  // Get User Orders
  static Future<Map<String, dynamic>> getUserOrders() async {
    try {
      String? token = await getToken();
      if (token == null) {
        return {'success': false, 'error': 'User not authenticated'};
      }

      final response = await http.get(
        Uri.parse('$orderServiceUrl/my-orders'),
        headers: {
          'Authorization': 'Bearer $token',
        },
      );

      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        return {'success': true, 'data': data};
      } else {
        final errorData = jsonDecode(response.body);
        return {'success': false, 'error': errorData['message'] ?? 'Failed to load orders'};
      }
    } catch (e) {
      return {'success': false, 'error': e.toString()};
    }
  }

  // Create Order
  static Future<Map<String, dynamic>> createOrder({
    required List<Map<String, dynamic>> items,
    required int billingAddressId,
    required int shippingAddressId,
    required String paymentMethod,
  }) async {
    try {
      String? token = await getToken();
      if (token == null) {
        return {'success': false, 'error': 'User not authenticated'};
      }

      final response = await http.post(
        Uri.parse('$orderServiceUrl'),
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer $token',
        },
        body: jsonEncode({
          'billing_address_id': billingAddressId,
          'shipping_address_id': shippingAddressId,
          'items': items,
          'payment_method': paymentMethod,
        }),
      );

      if (response.statusCode == 201) {
        final data = jsonDecode(response.body);
        return {'success': true, 'data': data};
      } else {
        final errorData = jsonDecode(response.body);
        return {'success': false, 'error': errorData['message'] ?? 'Failed to create order'};
      }
    } catch (e) {
      return {'success': false, 'error': e.toString()};
    }
  }

  // Get Available Countries and Currencies
  static Future<Map<String, dynamic>> getAvailableCountriesAndCurrencies() async {
    try {
      final response = await http.get(Uri.parse('$currencyServiceUrl/countries'));

      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        return {'success': true, 'data': data};
      } else {
        final errorData = jsonDecode(response.body);
        return {'success': false, 'error': errorData['message'] ?? 'Failed to load country settings'};
      }
    } catch (e) {
      return {'success': false, 'error': e.toString()};
    }
  }

  // Convert Currency
  static Future<Map<String, dynamic>> convertCurrency({
    required String fromCurrency,
    required String toCurrency,
    required double amount,
  }) async {
    try {
      final response = await http.get(
        Uri.parse('$currencyServiceUrl/convert?from=$fromCurrency&to=$toCurrency&amount=$amount'),
      );

      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        return {'success': true, 'data': data};
      } else {
        final errorData = jsonDecode(response.body);
        return {'success': false, 'error': errorData['message'] ?? 'Failed to convert currency'};
      }
    } catch (e) {
      return {'success': false, 'error': e.toString()};
    }
  }

  // Get Loyalty Program Status
  static Future<Map<String, dynamic>> getUserLoyaltyStatus(int userId) async {
    try {
      String? token = await getToken();
      if (token == null) {
        return {'success': false, 'error': 'User not authenticated'};
      }

      final response = await http.get(
        Uri.parse('$loyaltyServiceUrl/status/$userId'),
        headers: {
          'Authorization': 'Bearer $token',
        },
      );

      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        return {'success': true, 'data': data};
      } else {
        final errorData = jsonDecode(response.body);
        return {'success': false, 'error': errorData['message'] ?? 'Failed to load loyalty status'};
      }
    } catch (e) {
      return {'success': false, 'error': e.toString()};
    }
  }

  // Get Available Languages
  static Future<Map<String, dynamic>> getAvailableLanguages() async {
    try {
      final response = await http.get(Uri.parse('$languageServiceUrl/languages'));

      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        return {'success': true, 'data': data};
      } else {
        final errorData = jsonDecode(response.body);
        return {'success': false, 'error': errorData['message'] ?? 'Failed to load languages'};
      }
    } catch (e) {
      return {'success': false, 'error': e.toString()};
    }
  }

  // Get User Reviews
  static Future<Map<String, dynamic>> getUserReviews(int userId) async {
    try {
      String? token = await getToken();
      if (token == null) {
        return {'success': false, 'error': 'User not authenticated'};
      }

      final response = await http.get(
        Uri.parse('$reviewsServiceUrl/user/$userId'),
        headers: {
          'Authorization': 'Bearer $token',
        },
      );

      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        return {'success': true, 'data': data};
      } else {
        final errorData = jsonDecode(response.body);
        return {'success': false, 'error': errorData['message'] ?? 'Failed to load reviews'};
      }
    } catch (e) {
      return {'success': false, 'error': e.toString()};
    }
  }

  // Get AI Recommendations
  static Future<Map<String, dynamic>> getRecommendations(int userId) async {
    try {
      String? token = await getToken();
      if (token == null) {
        return {'success': false, 'error': 'User not authenticated'};
      }

      final response = await http.get(
        Uri.parse('$aiServiceUrl/recommendations?user_id=$userId'),
        headers: {
          'Authorization': 'Bearer $token',
        },
      );

      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        return {'success': true, 'data': data};
      } else {
        final errorData = jsonDecode(response.body);
        return {'success': false, 'error': errorData['message'] ?? 'Failed to get recommendations'};
      }
    } catch (e) {
      return {'success': false, 'error': e.toString()};
    }
  }

  // Get AI-Powered Product Search
  static Future<Map<String, dynamic>> searchProductsWithAI(String query) async {
    try {
      final response = await http.post(
        Uri.parse('$aiServiceUrl/search'),
        headers: {
          'Content-Type': 'application/json',
        },
        body: jsonEncode({
          'query': query,
        }),
      );

      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        return {'success': true, 'data': data};
      } else {
        final errorData = jsonDecode(response.body);
        return {'success': false, 'error': errorData['message'] ?? 'Failed to search products'};
      }
    } catch (e) {
      return {'success': false, 'error': e.toString()};
    }
  }

  // Logout
  static Future<void> logout() async {
    SharedPreferences prefs = await SharedPreferences.getInstance();
    await prefs.remove('token');
    await prefs.remove('user');
  }
}
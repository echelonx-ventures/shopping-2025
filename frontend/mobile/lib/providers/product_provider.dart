import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'dart:convert';

class ProductProvider with ChangeNotifier {
  List<Map<String, dynamic>> _products = [];
  Map<String, dynamic>? _selectedProduct;
  List<Map<String, dynamic>> _featuredProducts = [];

  List<Map<String, dynamic>> get products => [..._products];
  Map<String, dynamic>? get selectedProduct => _selectedProduct;
  List<Map<String, dynamic>> get featuredProducts => [..._featuredProducts];

  Future<void> fetchProducts({String? category, String? search, String sortBy = 'created_at', String order = 'DESC', int page = 1}) async {
    try {
      String url = 'http://localhost:3002?page=$page&sort_by=$sortBy&order=$order';
      if (category != null) url += '&category_id=$category';
      if (search != null) url += '&search=$search';

      final response = await http.get(Uri.parse(url));

      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        _products = List<Map<String, dynamic>>.from(data['products']);
        notifyListeners();
      } else {
        throw Exception('Failed to load products');
      }
    } catch (e) {
      throw Exception('Failed to load products: $e');
    }
  }

  Future<void> fetchProductById(String id) async {
    try {
      final response = await http.get(Uri.parse('http://localhost:3002/$id'));

      if (response.statusCode == 200) {
        _selectedProduct = json.decode(response.body);
        notifyListeners();
      } else {
        throw Exception('Failed to load product');
      }
    } catch (e) {
      throw Exception('Failed to load product: $e');
    }
  }

  Future<void> fetchFeaturedProducts() async {
    try {
      final response = await http.get(Uri.parse('http://localhost:3002/featured'));

      if (response.statusCode == 200) {
        _featuredProducts = List<Map<String, dynamic>>.from(json.decode(response.body));
        notifyListeners();
      } else {
        throw Exception('Failed to load featured products');
      }
    } catch (e) {
      throw Exception('Failed to load featured products: $e');
    }
  }
}
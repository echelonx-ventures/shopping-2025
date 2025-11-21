import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'dart:convert';

class CartProvider with ChangeNotifier {
  List<Map<String, dynamic>> _cartItems = [];

  List<Map<String, dynamic>> get cartItems => [..._cartItems];
  int get itemCount => _cartItems.length;
  double get totalAmount {
    return _cartItems.fold(0, (sum, item) => sum + (item['price'] * item['quantity']));
  }

  CartProvider() {
    _loadCart();
  }

  Future<void> _loadCart() async {
    SharedPreferences prefs = await SharedPreferences.getInstance();
    String? cartData = prefs.getString('cart');

    if (cartData != null) {
      _cartItems = List<Map<String, dynamic>>.from(json.decode(cartData));
    }
    notifyListeners();
  }

  Future<void> _saveCart() async {
    SharedPreferences prefs = await SharedPreferences.getInstance();
    await prefs.setString('cart', json.encode(_cartItems));
  }

  void addToCart(Map<String, dynamic> product) {
    final existingIndex = _cartItems.indexWhere((item) => item['prod_id'] == product['prod_id']);

    if (existingIndex >= 0) {
      _cartItems[existingIndex]['quantity'] += product['quantity'];
    } else {
      _cartItems.add({...product});
    }

    _saveCart();
    notifyListeners();
  }

  void removeFromCart(String prodId) {
    _cartItems.removeWhere((item) => item['prod_id'] == prodId);
    _saveCart();
    notifyListeners();
  }

  void updateQuantity(String prodId, int quantity) {
    if (quantity <= 0) {
      removeFromCart(prodId);
      return;
    }

    final existingIndex = _cartItems.indexWhere((item) => item['prod_id'] == prodId);
    if (existingIndex >= 0) {
      _cartItems[existingIndex]['quantity'] = quantity;
      _saveCart();
      notifyListeners();
    }
  }

  void clearCart() {
    _cartItems = [];
    _saveCart();
    notifyListeners();
  }
}
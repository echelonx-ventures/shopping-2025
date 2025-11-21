// mobile/lib/providers/order_provider.dart
import 'package:flutter/foundation.dart';
import '../services/api_service.dart';
import '../models/order.dart';

class OrderProvider with ChangeNotifier {
  List<Order> _orders = [];
  bool _loading = false;
  String? _error;

  List<Order> get orders => [..._orders];
  bool get loading => _loading;
  String? get error => _error;

  Future<void> fetchUserOrders() async {
    _loading = true;
    _error = null;
    notifyListeners();

    try {
      final result = await ApiService.getUserOrders();
      
      if (result['success']) {
        _orders = (result['data'] as List)
            .map((orderData) => Order.fromJson(orderData))
            .toList();
      } else {
        _error = result['error'];
      }
    } catch (e) {
      _error = e.toString();
    }

    _loading = false;
    notifyListeners();
  }
}
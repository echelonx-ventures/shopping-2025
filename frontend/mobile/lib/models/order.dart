// mobile/lib/models/order.dart
import 'product.dart';

class Order {
  final int orderId;
  final String orderNumber;
  final String orderStatus;
  final String paymentStatus;
  final double totalAmount;
  final DateTime createdAt;
  final List<OrderItem> items;

  Order({
    required this.orderId,
    required this.orderNumber,
    required this.orderStatus,
    required this.paymentStatus,
    required this.totalAmount,
    required this.createdAt,
    required this.items,
  });

  factory Order.fromJson(Map<String, dynamic> json) {
    return Order(
      orderId: json['order_id'] ?? 0,
      orderNumber: json['order_number'] ?? '',
      orderStatus: json['order_status'] ?? '',
      paymentStatus: json['payment_status'] ?? '',
      totalAmount: (json['total_amount'] is int) 
          ? (json['total_amount'] as int).toDouble() 
          : (json['total_amount'] as double?) ?? 0.0,
      createdAt: DateTime.tryParse(json['created_at'] ?? '') ?? DateTime.now(),
      items: (json['items'] as List?)
              ?.map((item) => OrderItem.fromJson(item))
              .toList() ?? [],
    );
  }
}

class OrderItem {
  final int itemId;
  final int prodId;
  final String productName;
  final int quantity;
  final double unitPrice;
  final double totalPrice;

  OrderItem({
    required this.itemId,
    required this.prodId,
    required this.productName,
    required this.quantity,
    required this.unitPrice,
    required this.totalPrice,
  });

  factory OrderItem.fromJson(Map<String, dynamic> json) {
    return OrderItem(
      itemId: json['item_id'] ?? 0,
      prodId: json['prod_id'] ?? 0,
      productName: json['product_name'] ?? '',
      quantity: json['quantity'] ?? 0,
      unitPrice: (json['unit_price'] is int) 
          ? (json['unit_price'] as int).toDouble() 
          : (json['unit_price'] as double?) ?? 0.0,
      totalPrice: (json['total_price'] is int) 
          ? (json['total_price'] as int).toDouble() 
          : (json['total_price'] as double?) ?? 0.0,
    );
  }
}
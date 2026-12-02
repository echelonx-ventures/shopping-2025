// mobile/lib/models/cart_item.dart
import 'product.dart';

class CartItem {
  final Product product;
  int quantity;

  CartItem({
    required this.product,
    required this.quantity,
  });

  double get totalPrice => product.salePrice != null 
      ? (product.salePrice! * quantity) 
      : (product.price * quantity);

  Map<String, dynamic> toJson() {
    return {
      'prod_id': product.prodId,
      'name': product.name,
      'price': product.salePrice ?? product.price,
      'image': product.images.isNotEmpty ? product.images[0] : '',
      'quantity': quantity,
    };
  }
}
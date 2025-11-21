// mobile/lib/models/product.dart
class Product {
  final int prodId;
  final String name;
  final String description;
  final double price;
  final double? salePrice;
  final int stockQuantity;
  final int categoryId;
  final String? categoryName;
  final double rating;
  final int numReviews;
  final List<String> images;
  final bool isActive;
  final bool isFeatured;
  final DateTime createdAt;

  Product({
    required this.prodId,
    required this.name,
    required this.description,
    required this.price,
    this.salePrice,
    required this.stockQuantity,
    required this.categoryId,
    this.categoryName,
    required this.rating,
    required this.numReviews,
    required this.images,
    required this.isActive,
    required this.isFeatured,
    required this.createdAt,
  });

  factory Product.fromJson(Map<String, dynamic> json) {
    return Product(
      prodId: json['prod_id'] ?? 0,
      name: json['name'] ?? '',
      description: json['description'] ?? '',
      price: (json['price'] is int) ? (json['price'] as int).toDouble() : (json['price'] as double?) ?? 0.0,
      salePrice: (json['sale_price'] is int) ? (json['sale_price'] as int).toDouble() : (json['sale_price'] as double?),
      stockQuantity: json['stock_quantity'] ?? 0,
      categoryId: json['category_id'] ?? 0,
      categoryName: json['category_name'],
      rating: (json['rating'] is int) ? (json['rating'] as int).toDouble() : (json['rating'] as double?) ?? 0.0,
      numReviews: json['num_reviews'] ?? 0,
      images: json['images'] != null 
          ? List<String>.from(json['images'].map((img) => img['image_url'] as String? ?? ''))
          : [],
      isActive: json['is_active'] ?? false,
      isFeatured: json['is_featured'] ?? false,
      createdAt: DateTime.tryParse(json['created_at'] ?? '') ?? DateTime.now(),
    );
  }
}
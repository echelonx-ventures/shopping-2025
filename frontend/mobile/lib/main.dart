// lib/main.dart
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:easyshop_mobile/providers/auth_provider.dart';
import 'package:easyshop_mobile/providers/product_provider.dart';
import 'package:easyshop_mobile/providers/cart_provider.dart';
import 'package:easyshop_mobile/providers/order_provider.dart';

import 'package:easyshop_mobile/screens/splash_screen.dart';
import 'package:easyshop_mobile/screens/home_screen.dart';
import 'package:easyshop_mobile/screens/product_list_screen.dart';
import 'package:easyshop_mobile/screens/product_detail_screen.dart';
import 'package:easyshop_mobile/screens/cart_screen.dart';
import 'package:easyshop_mobile/screens/checkout_screen.dart';
import 'package:easyshop_mobile/screens/login_screen.dart';
import 'package:easyshop_mobile/screens/register_screen.dart';
import 'package:easyshop_mobile/screens/profile_screen.dart';
import 'package:easyshop_mobile/screens/order_history_screen.dart';
import 'package:easyshop_mobile/screens/search_screen.dart';
import 'package:easyshop_mobile/screens/order_tracking_screen.dart';

void main() {
  runApp(const EasyShopApp());
}

class EasyShopApp extends StatelessWidget {
  const EasyShopApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        ChangeNotifierProvider(create: (_) => AuthProvider()),
        ChangeNotifierProvider(create: (_) => ProductProvider()),
        ChangeNotifierProvider(create: (_) => CartProvider()),
        ChangeNotifierProvider(create: (_) => OrderProvider()),
      ],
      child: MaterialApp(
        title: 'EasyShop - AI-Powered E-Commerce',
        theme: ThemeData(
          primarySwatch: Colors.blue,
          visualDensity: VisualDensity.adaptivePlatformDensity,
        ),
        home: const SplashScreen(),
        routes: {
          '/home': (context) => const HomeScreen(),
          '/products': (context) => const ProductListScreen(),
          '/product_detail': (context) => const ProductDetailScreen(),
          '/cart': (context) => const CartScreen(),
          '/checkout': (context) => const CheckoutScreen(),
          '/login': (context) => const LoginScreen(),
          '/register': (context) => const RegisterScreen(),
          '/profile': (context) => const ProfileScreen(),
          '/orders': (context) => const OrderHistoryScreen(),
          '/search': (context) => const SearchScreen(),
          '/order-tracking': (context) => OrderTrackingScreen(
            order: ModalRoute.of(context)!.settings.arguments as dynamic,
          ),
        },
        debugShowCheckedModeBanner: false,
      ),
    );
  }
}
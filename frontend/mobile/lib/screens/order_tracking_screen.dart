import 'package:flutter/material.dart';
import '../models/order.dart';

class OrderTrackingScreen extends StatelessWidget {
  final Order order;

  const OrderTrackingScreen({super.key, required this.order});

  @override
  Widget build(BuildContext context) {
    final steps = ['Placed', 'Confirmed', 'Shipped', 'Out for Delivery', 'Delivered'];
    final currentStep = steps.indexOf(order.status);
    final activeStep = currentStep >= 0 ? currentStep : 0;

    return Scaffold(
      appBar: AppBar(title: const Text('Order Tracking')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Order #${order.id}', style: Theme.of(context).textTheme.titleLarge),
                  const SizedBox(height: 8),
                  _infoRow('Status', order.status),
                  _infoRow('Total', '\$${order.total.toStringAsFixed(2)}'),
                  _infoRow('Date', order.createdAt),
                ],
              ),
            ),
          ),
          const SizedBox(height: 16),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Tracking', style: Theme.of(context).textTheme.titleMedium),
                  const SizedBox(height: 16),
                  ...List.generate(steps.length, (i) {
                    final isCompleted = i <= activeStep;
                    final isLast = i == steps.length - 1;
                    return Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Column(
                          children: [
                            Icon(
                              isCompleted ? Icons.check_circle : Icons.radio_button_unchecked,
                              color: isCompleted ? Colors.green : Colors.grey,
                              size: 24,
                            ),
                            if (!isLast)
                              Container(
                                width: 2,
                                height: 32,
                                color: isCompleted ? Colors.green : Colors.grey[300],
                              ),
                          ],
                        ),
                        const SizedBox(width: 12),
                        Padding(
                          padding: EdgeInsets.only(bottom: isLast ? 0 : 24),
                          child: Text(
                            steps[i],
                            style: TextStyle(
                              fontSize: 16,
                              fontWeight: isCompleted ? FontWeight.bold : FontWeight.normal,
                              color: isCompleted ? Colors.black : Colors.grey,
                            ),
                          ),
                        ),
                      ],
                    );
                  }),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _infoRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label, style: const TextStyle(color: Colors.grey)),
          Text(value, style: const TextStyle(fontWeight: FontWeight.w500)),
        ],
      ),
    );
  }
}
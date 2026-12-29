import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:dmor_land_control/core/router/routes.dart';
import 'package:dmor_land_control/features/auth/login_screen.dart';
import 'package:dmor_land_control/features/dashboard/dashboard_screen.dart';

class AppRouter {
  static final navigatorKey = GlobalKey<NavigatorState>();
  
  static Route<dynamic>? onGenerateRoute(RouteSettings settings) {
    final args = settings.arguments as Map<String, dynamic>?;
    
    switch (settings.name) {
      case Routes.auth:
        return MaterialPageRoute(
          builder: (_) => const LoginScreen(),
        );
      case Routes.dashboard:
        return MaterialPageRoute(
          builder: (_) => const DashboardScreen(),
        );
      default:
        return MaterialPageRoute(
          builder: (_) => const LoginScreen(),
        );
    }
  }
  
  static Future<void> login() async {
    // TODO: Implement login logic
  }
  
  static Future<void> logout() async {
    await Supabase.instance.client.auth.signOut();
    navigatorKey.currentState?.pushReplacementNamed(Routes.auth);
  }
}

enum Routes {
  auth,
  dashboard,
}

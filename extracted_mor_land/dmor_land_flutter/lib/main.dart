import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:dmor_land_control/core/router/app_router.dart';
import 'package:dmor_land_control/core/theme/app_theme.dart';
import 'package:dmor_land_control/core/localization/app_localizations.dart';

void main() async {
  // Initialize Supabase
  await Supabase.initialize(
    url: String.fromEnvironment('VITE_SUPABASE_URL'),
    anonKey: String.fromEnvironment('VITE_SUPABASE_PUBLISHABLE_KEY'),
  );
  
  runApp(const DMORControlApp());
}

class DMORControlApp extends StatelessWidget {
  const DMORControlApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'DMOR CONTROL',
      theme: AppTheme.lightTheme,
      darkTheme: AppTheme.darkTheme,
      themeMode: ThemeMode.system,
      home: const AuthGate(),
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      navigatorKey: AppRouter.navigatorKey,
    );
  }
}

class AuthGate extends StatelessWidget {
  const AuthGate({super.key});

  @override
  Widget build(BuildContext context) {
    final supabase = Supabase.instance.client;
    
    // Check auth state
    return StreamBuilder(
      stream: supabase.auth.onAuthStateChange,
      builder: (context, snapshot) {
        final session = snapshot.data?.session;
        
        // If user is logged in and is admin, go to dashboard
        // Otherwise show auth screen
        if (session != null) {
          // TODO: Check admin role via profiles table
          return const DashboardScreen();
        }
        
        return const LoginScreen();
      },
    );
  }
}

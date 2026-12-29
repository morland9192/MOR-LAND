import 'package:flutter/material.dart';

/// App Theme Configuration
class AppTheme {
  /// Light theme data for DMOR CONTROL
  static final lightTheme = ThemeData(
    useMaterial3: true,
    brightness: Brightness.light,
    primarySwatch: _emeraldGreen,
    scaffoldBackgroundColor: Colors.white,
    colorScheme: ColorScheme.light(
      primary: const Color(0xFF01A164), // Emerald Green
      onPrimary: Colors.white,
      secondary: const Color(0xFF6C757D), // Neutral gray
      onSecondary: Colors.white,
      surface: Colors.white,
      onSurface: const Color(0xFF212529), // Charcoal black
    ),
    textTheme: const TextTheme(
      displayLarge: TextStyle(
        color: Color(0xFF212529),
        fontSize: 32.0,
        fontWeight: FontWeight.bold,
      ),
      bodyLarge: TextStyle(
        color: Color(0xFF212529),
        fontSize: 16.0,
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: const Color(0xFF01A164),
        foregroundColor: Colors.white,
        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(8),
        ),
      ),
    ),
    iconTheme: const IconThemeData(color: Color(0xFF01A164)),
  );

  /// Dark theme data for DMOR CONTROL
  static final darkTheme = ThemeData(
    useMaterial3: true,
    brightness: Brightness.dark,
    scaffoldBackgroundColor: const Color(0xFF07130F), // Charcoal black
    colorScheme: ColorScheme.dark(
      primary: const Color(0xFF01A164), // Emerald Green
      onPrimary: Color(0xFF07130F),
      secondary: const Color(0xFF6C757D),
      onSecondary: Color(0xFF07130F),
      surface: const Color(0xFF0D1321),
      onSurface: Colors.white,
    ),
    textTheme: const TextTheme(
      displayLarge: TextStyle(
        color: Colors.white,
        fontSize: 32.0,
        fontWeight: FontWeight.bold,
      ),
      bodyLarge: TextStyle(
        color: Colors.white,
        fontSize: 16.0,
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: const Color(0xFF01A164),
        foregroundColor: Color(0xFF07130F),
        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(8),
        ),
      ),
    ),
    iconTheme: const IconThemeData(color: Color(0xFF01A164)),
  );

  /// Emerald green color constant
  static Color get emeraldGreen => const Color(0xFF01A164);

  /// Charcoal black color constant
  static Color get charcoalBlack => const Color(0xFF212529);
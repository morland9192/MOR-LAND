/// Core constants for DMOR LAND CONTROL
class AppConstants {
  /// App strings
  static const appName = 'DMOR CONTROL';
  static const appVersion = '1.0.0';
  
  /// Supabase configuration
  static const supabaseUrl = 'https://mduojcfwovuzytouyrfp.supabase.co';
  static const supabaseAnonKey = 'sb_publishable_YourKeyHere';
  
  /// UI constants
  static const double paddingSmall = 8.0;
  static const double paddingMedium = 16.0;
  static const double paddingLarge = 24.0;
  static const double borderRadius = 8.0;
  
  /// Color constants
  static const Color charcoalBlack = Color(0xFF212529);
  static const Color emeraldGreen = Color(0xFF01A164);
  static const Color white = Colors.white;
  static const Color darkBackground = Color(0xFF07130F);
  
  /// Font sizes
  static const double fontSizeTitle = 32.0;
  static const double fontSizeBody = 16.0;
  static const double fontSizeLabel = 14.0;
  
  /// Asset paths
  static const String iconPath = 'assets/icons/';
  static const String imagePath = 'assets/images/';
  static const String fontPath = 'assets/fonts/';
  static const String backgroundPath = 'assets/backgrounds/';
  
  /// Supported languages
  static const List<String> supportedLanguages = ['ar', 'tr'];
}

/// Exception types
class AppException implements Exception {
  final String message;
  final String? code;
  
  AppException(this.message, [this.code]);
  
  @override
  String toString() => 'AppException: $message';
}

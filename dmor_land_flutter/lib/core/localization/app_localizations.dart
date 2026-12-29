import 'package:flutter/material.dart';

class AppLocalizations {
  static const List<Locale> supportedLocales = [
    Locale('ar', 'SA'), // Arabic
    Locale('tr', 'TR'), // Turkish
  ];

  static final List<LocalizationsDelegate<AppLocalizations>> localizationsDelegates = [
    GlobalMaterialLocalizations.delegate,
    GlobalCupertinoLocalizations.delegate,
    GlobalWidgetsLocalizations.delegate,
  ];

  /// Translate key
  static String translate(BuildContext context, String key) {
    // TODO: Implement localization lookup
    return key;
  }
}

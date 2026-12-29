# DMOR LAND CONTROL - Flutter Application

## Project Overview
DMOR LAND CONTROL is the administrative control center for the DMOR LAND ecosystem. This Flutter application provides the owner with complete management capabilities for the DMOR LAND app and website.

## Features
- Owner authentication and authorization
- Dashboard with real statistics
- Message center for conversations
- Media studio for images and files
- Content management
- Website management
- App management
- Memories management
- Surprise studio
- Music studio
- Video studio
- Notifications management
- Calendar management
- Analytics
- Storage management
- Activity logs
- Security center
- Settings and language preferences

## Getting Started

### Prerequisites
- Flutter SDK 3.5.0 or higher
- Dart SDK 3.2+ 
- Android Studio Arctic Fox or newer
- Git

### Installation
1. Clone the repository
2. Run `flutter pub get` to install dependencies
3. Set up Supabase configuration in `.env` file
4. Run `flutter run` to start the application

### Configuration
- Copy `.env.example` to `.env`
- Add your Supabase project URL and publishable key
- Configure Android Keystore for release builds

### Building
- Debug: `flutter build apk --debug`
- Release: `flutter build apk --release` (requires signing configuration)

## Project Structure
```
lib/
  core/
    config/
    constants/
    errors/
    utils/
    localization/
    theme/
    router/
  data/
    models/
    repositories/
  services/
    supabase_service.dart
    auth_service.dart
    dashboard_service.dart
    message_service.dart
    content_service.dart
    media_service.dart
    notification_service.dart
  features/
    auth/
    dashboard/
    messages/
    media/
    content/
    memories/
    surprises/
    notifications/
    calendar/
    analytics/
    security/
    settings/
  shared/
    widgets/

assets/
  icons/
  images/
  fonts/
  backgrounds/

android/
  # Full Android Gradle configuration

test/
integration_test/

## Available Scripts
- `flutter pub get` - Install dependencies
- `dart format --set-exit-if-changed .` - Format code
- `flutter analyze` - Analyze code
- `flutter test` - Run unit and widget tests
- `flutter build apk --debug` - Build debug APK
- `flutter build apk --release` - Build release APK

## Supabase Configuration
- Project URL: https://mduojcfwovuzytouyrfp.supabase.co
- Publishable key only (never service_role)
- Bucket: dmor-media (created via migration)
- RLS policies enforced at database level

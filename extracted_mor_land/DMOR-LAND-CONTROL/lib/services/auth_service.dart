import 'package:supabase_flutter/supabase_flutter.dart';

/// Authentication service for DMOR LAND CONTROL
class AuthService {
  final SupabaseClient _client = Supabase.instance.client;
  
  /// Current user
  User? get currentUser => _client.auth.currentUser;
  
  /// Check if user is logged in
  bool get isLoggedIn => _client.auth.currentUser != null;
  
  /// Login with email and password
  Future<AuthResponse> login({required String email, required String password}) async {
    return await _client.auth.signInWithPassword(
      email: email,
      password: password,
    );
  }
  
  /// Register new user
  Future<AuthResponse> register({
    required String email,
    required String password,
    String? displayName,
  }) async {
    return await _client.auth.signUp(
      email: email,
      password: password,
      data: displayName != null ? {'display_name': displayName} : null,
    );
  }
  
  /// Forgot password
  Future<void> forgotPassword({required String email}) async {
    await _client.auth.resetPasswordForEmail(email);
  }
  
  /// Sign out
  Future<void> logout() async {
    await _client.auth.signOut();
  }
  
  /// Get user role from profiles table
  Future<String?> getUserRole() async {
    final user = _client.auth.currentUser;
    if (user == null) return null;
    
    final profile = await _client
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single();
    
    return profile['role'] as String?;
  }
  
  /// Check if user is admin
  Future<bool> isAdmin() async {
    final role = await getUserRole();
    return role == 'admin';
  }
}

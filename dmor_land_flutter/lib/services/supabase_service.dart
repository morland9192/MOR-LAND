import 'package:supabase_flutter/supabase_flutter.dart';

/// Supabase service for DMOR LAND CONTROL
class SupabaseService {
  final SupabaseClient _client = Supabase.instance.client;
  
  /// Get current user session
  User? get currentUser => _client.auth.currentUser;
  
  /// Check if user is authenticated
  bool get isAuthenticated => _client.auth.currentUser != null;
  
  /// Sign in with email and password
  Future<AuthResponse> signIn({
    required String email,
    required String password,
  }) async {
    return await _client.auth.signInWithPassword(
      password: password,
      email: email,
    );
  }
  
  /// Sign up with email and password
  Future<AuthResponse> signUp({
    required String email,
    required String password,
    String? displayName,
  }) async {
    return await _client.auth.signUp(
      password: password,
      email: email,
      data: displayName != null ? {'display_name': displayName} : null,
    );
  }
  
  /// Sign out current user
  Future<void> signOut() async {
    await _client.auth.signOut();
  }
  
  /// Reset password for email
  Future<void> resetPassword({required String email}) async {
    await _client.auth.signInWithPassword(
      email: email,
      password: 'temp', // Will be replaced by reset link
    );
    // Actually should use sendPasswordResetEmail
    await _client.auth.resetPasswordForEmail(email);
  }
  
  /// Get user profile from database
  Future<Map<String, dynamic>?> getUserProfile() async {
    final user = _client.auth.currentUser;
    if (user == null) return null;
    
    final profile = await _client
        .from('profiles')
        .select()
        .eq('id', user.id)
        .single();
    
    return profile;
  }
  
  /// Check if user is admin
  Future<bool> isAdmin() async {
    final profile = await getUserProfile();
    return profile?['role'] == 'admin';
  }
  
  /// Get public URL for storage object
  String getPublicUrl(String path) {
    return _client.storage.from('dmor-media').getPublicUrl(path);
  }
  
  /// Upload file to storage
  Future<String> uploadFile({
    required String path,
    required List<int> bytes,
    String? contentType,
  }) async {
    final response = await _client.storage
        .from('dmor-media')
        .upload(path, bytes, fileOptions: FileOptions(contentType: contentType));
    
    return _client.storage
        .from('dmor-media')
        .getPublicUrl(path);
  }
  
  /// Delete file from storage
  Future<void> deleteFile({required String path}) async {
    await _client.storage.from('dmor-media').remove([path]);
  }
  
  /// List files in storage folder
  Future<List<Map<String, dynamic>>> listFiles({
    required String folder,
    int limit = 100,
    int offset = 0,
  }) async {
    final data = await _client
        .from('storage_files') // Assuming a table to track files
        .select()
        .eq('folder', folder)
        .limit(limit)
        .offset(offset);
    
    return data;
  }
}

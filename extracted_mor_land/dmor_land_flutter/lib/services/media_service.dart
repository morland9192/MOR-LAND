import 'package:supabase_flutter/supabase_flutter.dart';

/// Media service for DMOR LAND CONTROL
class MediaService {
  final SupabaseClient _client = Supabase.instance.client;
  final SupabaseService _supabaseService = SupabaseService();
  
  /// Upload media file
  Future<String> uploadMedia({
    required List<int> fileBytes,
    required String fileName,
    required String mimeType,
  }) async {
    // Generate unique filename
    final timestamp = DateTime.now().millisecondsSinceEpoch;
    final uniqueName = '${timestamp}_$fileName';
    
    return await _supabaseService.uploadFile(
      path: 'media/$uniqueName',
      bytes: fileBytes,
      contentType: mimeType,
    );
  }
  
  /// Get media file URL
  String getMediaUrl({required String path}) {
    return _supabaseService.getPublicUrl(path);
  }
  
  /// List media files in folder
  Future<List<Map<String, dynamic>>> listMediaFiles({
    required String folder,
    int limit = 50,
    int offset = 0,
  }) async {
    final files = await _client.from('media').select().eq('folder', folder).limit(limit).offset(offset).execute();
    return files;
  }
  
  /// Delete media file
  Future<void> deleteMedia({required String path}) async {
    await _client.from('media').delete().eq('storage_path', path);
    await _client.storage.from('dmor-media').remove([path]);
  }
}

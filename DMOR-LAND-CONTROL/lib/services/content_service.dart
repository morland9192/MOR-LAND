import 'package:supabase_flutter/supabase_flutter.dart';

/// Content service for DMOR LAND CONTROL
class ContentService {
  final SupabaseClient _client = Supabase.instance.client;
  
  /// Get published content items
  Future<List<Map<String, dynamic>>> getPublishedContent({
    String? category,
    int limit = 50,
    int offset = 0,
  }) async {
    final query = _client.from('content_items').select().eq('status', 'published');
    
    if (category != null) {
      query.eq('category', category);
    }
    
    return query.order('created_at', ascending: false).limit(limit).offset(offset).execute();
  }
  
  /// Get content item by ID
  Future<Map<String, dynamic>?> getContentById({required String id}) async {
    final result = await _client.from('content_items').select().eq('id', id).single();
    return result;
  }
  
  /// Create new content item
  Future<Map<String, dynamic>> createContent({
    required String title,
    required String content,
    required String category,
    String? targetAudience, // 'admin', 'app', 'website'
    String? mediaUrl,
  }) async {
    final user = _client.auth.currentUser;
    if (user == null) {
      throw Exception('User not authenticated');
    }
    
    final newContent = {
      'title': title,
      'content': content,
      'category': category,
      'target_audience': targetAudience,
      'status': 'pending', // Default status
      'created_by': user.id,
      'created_at': DateTime.now().toIso8601String(),
    };
    
    if (mediaUrl != null) {
      newContent['media_url'] = mediaUrl;
    }
    
    final result = await _client.from('content_items').insert(newContent).single();
    return result;
  }
  
  /// Update content item
  Future<Map<String, dynamic>> updateContent({
    required String id,
    String? title,
    String? content,
    String? status,
    String? targetAudience,
  }) async {
    final updateData = <String, dynamic>{};
    if (title != null) updateData['title'] = title;
    if (content != null) updateData['content'] = content;
    if (status != null) updateData['status'] = status;
    if (targetAudience != null) updateData['target_audience'] = targetAudience;
    
    final result = await _client.from('content_items').update(updateData).eq('id', id).single();
    return result;
  }
  
  /// Delete content item
  Future<void> deleteContent({required String id}) async {
    await _client.from('content_items').delete().eq('id', id);
  }
}

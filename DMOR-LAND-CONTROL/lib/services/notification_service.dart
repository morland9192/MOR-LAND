import 'package:supabase_flutter/supabase_flutter.dart';

/// Notification service for DMOR LAND CONTROL
class NotificationService {
  final SupabaseClient _client = Supabase.instance.client;
  
  /// Send notification to user
  Future<Map<String, dynamic>> sendNotification({
    required String userId,
    required String title,
    required String body,
    String? data,
  }) async {
    final notification = {
      'user_id': userId,
      'title': title,
      'body': body,
      'data': data,
      'created_at': DateTime.now().toIso8601String(),
      'is_read': false,
    };
    
    final result = await _client.from('notifications').insert(notification).single();
    return result;
  }
  
  /// Get user notifications
  Future<List<Map<String, dynamic>>> getUserNotifications({
    required String userId,
    int limit = 50,
    int offset = 0,
    bool? unreadOnly,
  }) async {
    final query = _client.from('notifications').select().eq('user_id', userId);
    
    if (unreadOnly == true) {
      query.eq('is_read', false);
    }
    
    return query.order('created_at', ascending: false).limit(limit).offset(offset).execute();
  }
  
  /// Mark notification as read
  Future<void> markAsRead({required String notificationId}) async {
    await _client.from('notifications').update({'is_read': true}).eq('id', notificationId);
  }
  
  /// Get unread notifications count
  Future<int> getUnreadCount({required String userId}) async {
    final count = await _client.from('notifications').select('id', count: 'exact').eq('user_id', userId).eq('is_read', false).execute();
    return count ?? 0;
  }
}

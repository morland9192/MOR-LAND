import 'package:supabase_flutter/supabase_flutter.dart';

/// Message service for DMOR LAND CONTROL
class MessageService {
  final SupabaseClient _client = Supabase.instance.client;
  
  /// Send a new message
  Future<Map<String, dynamic>> sendMessage({
    required String recipientId,
    required String content,
    required String messageType, // 'text', 'image', 'file'
  }) async {
    final user = _client.auth.currentUser;
    if (user == null) {
      throw Exception('User not authenticated');
    }
    
    final message = {
      'sender_id': user.id,
      'recipient_id': recipientId,
      'content': content,
      'message_type': messageType,
      'is_read': false,
      'created_at': DateTime.now().toIso8601String(),
    };
    
    final result = await _client.from('messages').insert(message).single();
    return result;
  }
  
  /// Get messages for a conversation
  Future<List<Map<String, dynamic>>> getMessages({
    required String conversationId,
    int limit = 50,
    int offset = 0,
  }) async {
    final messages = await _client
        .from('messages')
        .select()
        .or('sender_id.eq.$conversationId,recipient_id.eq.$conversationId')
        .order('created_at', ascending: false)
        .limit(limit)
        .offset(offset);
    
    return messages;
  }
  
  /// Mark message as read
  Future<void> markAsRead({required String messageId}) async {
    await _client.from('messages').update({'is_read': true}).eq('id', messageId);
  }
  
  /// Get unread messages count
  Future<int> getUnreadCount({required String recipientId}) async {
    final count = await _client
        .from('messages')
        .select('id', count: 'exact')
        .eq('recipient_id', recipientId)
        .eq('is_read', false);
    
    return count ?? 0;
  }
}

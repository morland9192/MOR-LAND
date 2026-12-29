import 'package:supabase_flutter/supabase_flutter.dart';

/// Dashboard service for DMOR LAND CONTROL
class DashboardService {
  final SupabaseClient _client = Supabase.instance.client;
  
  /// Get statistics for dashboard
  Future<Map<String, int>> getStatistics() async {
    final counts = <String, int>{};
    
    // Count messages
    final messageCount = await _client
        .from('messages')
        .select('id', count: 'exact');
    counts['messages'] = messageCount ?? 0;
    
    // Count content items
    final contentCount = await _client
        .from('content_items')
        .select('id', count: 'exact');
    counts['content'] = contentCount ?? 0;
    
    // Count media
    final mediaCount = await _client
        .from('media')
        .select('id', count: 'exact');
    counts['media'] = mediaCount ?? 0;
    
    // Count memories
    final memoriesCount = await _client
        .from('memories')
        .select('id', count: 'exact');
    counts['memories'] = memoriesCount ?? 0;
    
    return counts;
  }
  
  /// Get recent activity
  Future<List<Map<String, dynamic>>> getRecentActivity({
    int limit = 10,
  }) async {
    final activity = await _client
        .from('activity_logs')
        .select()
        .order('created_at', ascending: false)
        .limit(limit);
    
    return activity;
  }
  
  /// Get pending approvals count
  Future<int> getPendingApprovals() async {
    final count = await _client
        .from('content_items')
        .select('id', count: 'exact')
        .eq('status', 'pending');
    
    return count ?? 0;
  }
}

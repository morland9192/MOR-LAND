import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:dmor_land_control/core/theme/app_theme.dart';

/// Dashboard feature for DMOR LAND CONTROL
class DashboardFeature {
  final SupabaseClient _client = Supabase.instance.client;
  
  /// Build dashboard screen widget
  static Widget buildDashboardScreen(BuildContext context) {
    final _statistics = Future<Map<String, int>>();
    final _recentActivity = Future<List<Map<String, dynamic>>>();
    final _isLoading = ValueNotifier<bool>(true);
    final _errorMessage = ValueNotifier<String?>(null);
    
    // Load data
    _loadData() async {
      _isLoading.value = true;
      try {
        final dashboardService = DashboardService();
        _statistics = dashboardService.getStatistics();
        _recentActivity = dashboardService.getRecentActivity(limit: 10);
      } catch (e) {
        _errorMessage.value = e.toString();
      } finally {
        _isLoading.value = false;
      }
    }
    
    _loadData();
    
    return Scaffold(
      appBar: AppBar(
        title: Text(AppLocalizations.translate(context, 'dashboard.dashboard')),
        actions: [
          IconButton(
            icon: const Icon(Icons.logout),
            onPressed: () async {
              await Supabase.instance.client.auth.signOut();
              Navigator.pushNamedAndRemoveUntil(
                context,
                '/auth',
                (route) => false,
              );
            },
          ),
        ],
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : SingleChildScrollView(
              padding: const EdgeInsets.all(AppConstants.paddingMedium),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Statistics cards
                  _buildStatisticsCards(context),
                  const SizedBox(height: AppConstants.paddingLarge),
                  
                  // Recent activity
                  Text(
                    AppLocalizations.translate(context, 'dashboard.recent_activity'),
                    style: Theme.of(context).textTheme.titleLarge,
                  ),
                  const SizedBox(height: AppConstants.paddingMedium),
                  _buildRecentActivity(context),
                ],
              ),
            ),
      ),
    );
  }
  
  /// Build statistics cards widget
  static Widget _buildStatisticsCards(BuildContext context) {
    return ValueListenableBuilder(
      valueListenable: ValueNotifier(_isLoading.value),
      builder: (context, isLoading, child) {
        return FutureBuilder<Map<String, int>>(
          future: _statistics,
          builder: (context, statsSnapshot) {
            if (statsSnapshot.connectionState == ConnectionState.waiting) {
              return const Center(child: CircularProgressIndicator());
            }
            
            if (statsSnapshot.hasError) {
              return Text(AppLocalizations.translate(context, 'dashboard.error_loading_stats'));
            }
            
            final stats = statsSnapshot.data!;
            return Row(
              mainAxisAlignment: MainAxisAlignment.spaceEvenly,
              children: [
                _StatCard(
                  icon: Icons.message,
                  label: AppLocalizations.translate(context, 'dashboard.messages'),
                  value: stats['messages'] ?? 0,
                  color: AppTheme.emeraldGreen,
                ),
                _StatCard(
                  icon: Icons.folder,
                  label: AppLocalizations.translate(context, 'dashboard.content'),
                  value: stats['content'] ?? 0,
                  color: AppTheme.charcoalBlack,
                ),
                _StatCard(
                  icon: Icons.image,
                  label: AppLocalizations.translate(context, 'dashboard.media'),
                  value: stats['media'] ?? 0,
                  color: AppTheme.emeraldGreen,
                ),
                _StatCard(
                  icon: Icons.memory,
                  label: AppLocalizations.translate(context, 'dashboard.memories'),
                  value: stats['memories'] ?? 0,
                  color: AppTheme.charcoalBlack,
                ),
              ],
            );
          },
        );
      },
    );
  }
  
  /// Build recent activity list widget
  static Widget _buildRecentActivity(BuildContext context) {
    return FutureBuilder<List<Map<String, dynamic>>>(
      future: _recentActivity,
      builder: (context, activitySnapshot) {
        if (activitySnapshot.connectionState == ConnectionState.waiting) {
          return const Center(child: CircularProgressIndicator());
        }
        
        if (activitySnapshot.hasError) {
          return Text(AppLocalizations.translate(context, 'dashboard.error_loading_activity'));
        }
        
        final activities = activitySnapshot.data!;
        
        if (activities.isEmpty) {
          return Text(AppLocalizations.translate(context, 'dashboard.no_activity'));
        }
        
        return ListView.builder(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          itemCount: activities.length,
          itemBuilder: (context, index) {
            final activity = activities[index];
            return ListTile(
              leading: const Icon(Icons.info, size: 28),
              title: Text('${AppLocalizations.translate(context, 'dashboard.at')}: ${_formatDate(activity['created_at'])}'),
              subtitle: Text('${AppLocalizations.translate(context, 'dashboard.action')}: ${activity['action']}'),
            );
          },
        );
      },
    );
  }
  
  /// Format date string
  static String _formatDate(String? dateString) {
    if (dateString == null) return '';
    try {
      final date = DateTime.parse(dateString);
      return '${date.day}/${date.month}/${date.year}';
    } catch (e) {
      return dateString;
    }
  }
}

class _StatCard extends StatelessWidget {
  final IconData icon;
  final String label;
  final int value;
  final Color color;
  
  const _StatCard({
    required this.icon,
    required this.label,
    required this.value,
    required this.color,
    super.key,
  });
  
  @override
  Widget build(BuildContext context) {
    return Card(
      color: Theme.of(context).colorScheme.surface,
      child: Padding(
        padding: const EdgeInsets.all(AppConstants.paddingMedium),
        child: Column(
          children: [
            Icon(icon, color: color, size: 32),
            const SizedBox(height: AppConstants.paddingSmall),
            Text(
              value.toString(),
              style: Theme.of(context).textTheme.titleMedium?.copyWith(
                color: color,
                fontWeight: FontWeight.bold,
              ),
            ),
            const SizedBox(height: AppConstants.paddingSmall),
            Text(label),
          ],
        ),
      ),
    );
  }
}

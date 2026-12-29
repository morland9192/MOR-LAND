import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:dmor_land_control/core/constants/app_constants.dart';
import 'package:dmor_land_control/core/localization/app_localizations.dart';

/// Auth feature for DMOR LAND CONTROL
class AuthFeature {
  final SupabaseClient _client = Supabase.instance.client;
  
  /// Login screen widget
  static Widget buildLoginScreen(BuildContext context, Function() onLoginSuccess) {
    final _formKey = GlobalKey<FormState>();
    final _emailController = TextEditingController();
    final _passwordController = TextEditingController();
    final _isLoading = ValueNotifier<bool>(false);
    final _errorMessage = ValueNotifier<String?>(null);
    
    return Scaffold(
      appBar: AppBar(title: Text(AppLocalizations.translate(context, 'auth.login'))),
      body: Padding(
        padding: const EdgeInsets.all(AppConstants.paddingMedium),
        child: Form(
          key: _formKey,
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              TextFormField(
                controller: _emailController,
                decoration: const InputDecoration(
                  labelText: 'البريد الإلكتروني',
                  hintText: 'example@dmor.land',
                  prefixIcon: Icon(Icons.email),
                ),
                validator: (value) {
                  if (value == null || value.isEmpty) {
                    return 'Required';
                  }
                  if (!RegExp(r'^[\w-\.]+@([\w-]+\.)+[\w-]{2,4}$').hasMatch(value)) {
                    return 'Invalid email';
                  }
                  return null;
                },
              ),
              const SizedBox(height: AppConstants.paddingMedium),
              TextFormField(
                controller: _passwordController,
                decoration: const InputDecoration(
                  labelText: 'كلمة المرور',
                  hintText: 'Enter your password',
                  prefixIcon: Icon(Icons.lock),
                ),
                obscureText: true,
                validator: (value) {
                  if (value == null || value.isEmpty) {
                    return 'Required';
                  }
                  return null;
                },
              ),
              const SizedBox(height: AppConstants.paddingMedium),
              ValueListenableBuilder(
                valueListenable: _isLoading,
                builder: (context, isLoading, child) {
                  return ElevatedButton(
                    onPressed: isLoading ? null : () async {
                      if (_formKey.currentState!.validate()) {
                        _isLoading.value = true;
                        _errorMessage.value = null;
                        
                        try {
                          final response = await Supabase.instance.client.auth.signInWithPassword(
                            email: _emailController.text.trim(),
                            password: _passwordController.text.trim(),
                          );
                          
                          if (response.user != null) {
                            // Check if user is admin
                            final isAdmin = await _checkAdminStatus();
                            if (isAdmin) {
                              onLoginSuccess();
                            } else {
                              _errorMessage.value = 'Access denied. Admin privileges required.';
                            }
                          }
                        } catch (e) {
                          _errorMessage.value = e.toString();
                        } finally {
                          _isLoading.value = false;
                        }
                      }
                    },
                    child: isLoading
                        ? const SizedBox(
                            width: 24,
                            height: 24,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          )
                        : const Text('تسجيل الدخول'),
                  );
                },
              ),
              const SizedBox(height: AppConstants.paddingSmall),
              ValueBuilder(builder: (context) => _errorMessage.value != null)
                  ? Text(
                      _errorMessage.value!,
                      style: const TextStyle(color: Colors.red),
                    )
                  : const SizedBox.shrink(),
              const SizedBox(height: AppConstants.paddingMedium),
              TextButton(
                onPressed: () {
                  // TODO: Forgot password logic
                },
                child: Text(AppLocalizations.translate(context, 'auth.forgot_password')),
              ),
            ],
          ),
        ),
      ),
    );
  }
  
  static Future<bool> _checkAdminStatus() async {
    final user = _client.auth.currentUser;
    if (user == null) return false;
    
    final profile = await _client
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single();
    
    return profile['role'] == 'admin';
  }
}

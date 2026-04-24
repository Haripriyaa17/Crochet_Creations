// js/supabase-config.js - FINAL CLEAN VERSION

// Your Supabase project details
const SUPABASE_URL = 'https://nobiaymiefmvqstbitrx.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5vYmlheW1pZWZtdnFzdGJpdHJ4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjAwNzQyNDMsImV4cCI6MjA3NTY1MDI0M30.qAMdgeyZyJ87kMjsQdJ43908XvdDbmN4WWqjpMREb3w';  // ← Paste your real anon key!!

// Load Supabase client from CDN global
const { createClient } = supabase;  // 'supabase' comes from CDN

// Create client
const supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Make available globally
window.supabase = supabaseClient;

// Reusable auth helper (replaces old auth-helper.js)
window.authHelper = {
  async getCurrentUser() {
    const { data: { user } } = await supabaseClient.auth.getUser();
    return user;
  },
  async signUp(email, password, fullName) {
    const { data, error } = await supabaseClient.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } }
    });
    return { data, error };
  },
  async signIn(email, password) {
    const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
    return { data, error };
  },
  async signOut() {
    const { error } = await supabaseClient.auth.signOut();
    return { error };
  },
  onAuthStateChange(callback) {
    return supabaseClient.auth.onAuthStateChange(callback);
  }
};

// Simple DB helper functions (replaces old db-helper.js)
window.dbHelper = {
  async getCartItems(userId) {
    return await supabaseClient
      .from('cart_items')
      .select('*, products(*)')
      .eq('user_id', userId);
  },
  async getFavorites(userId) {
    return await supabaseClient
      .from('favorites')
      .select('*, products(*)')
      .eq('user_id', userId);
  },
  async addToCart(userId, productId, quantity = 1) {
    const { data: existing } = await supabaseClient
      .from('cart_items')
      .select('id, quantity')
      .eq('user_id', userId)
      .eq('product_id', productId)
      .single();

    if (existing) {
      return await supabaseClient
        .from('cart_items')
        .update({ quantity: existing.quantity + quantity })
        .eq('id', existing.id);
    } else {
      return await supabaseClient
        .from('cart_items')
        .insert({ user_id: userId, product_id: productId, quantity });
    }
  },
  async removeFromCart(userId, productId) {
    return await supabaseClient
      .from('cart_items')
      .delete()
      .eq('user_id', userId)
      .eq('product_id', productId);
  },
  // Add more as needed (favorites, etc.)
};
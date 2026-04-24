// Enhanced navigation manager that handles different page layouts
class NavigationManager {
    constructor() {
        this.currentUser = null;
        this.userCart = {};
        this.userFavorites = {};
    }

    async initialize() {
        // Get current user
        this.currentUser = await authHelper.getCurrentUser();
        
        // Load user data if logged in
        if (this.currentUser) {
            await this.loadUserData();
        } else {
            this.loadLocalStorageData();
        }
        
        // Update all navigation elements
        this.updateNavigationState();
        this.updateCartCount();
        this.updateFavoritesCount();
        
        // Listen for auth changes
        if (window.authHelper) {
            authHelper.onAuthStateChange((event, session) => {
                this.currentUser = session?.user || null;
                this.updateNavigationState();
                if (this.currentUser) {
                    this.loadUserData();
                } else {
                    this.loadLocalStorageData();
                }
                this.updateCartCount();
                this.updateFavoritesCount();
            });
        }
    }

    async loadUserData() {
    if (!this.currentUser) return;

    try {
        // Load Cart
        const { data: cartData, error: cartError } = await supabase
            .from('cart_items')
            .select('product_id, quantity, products(name)')
            .eq('user_id', this.currentUser.id);

        if (cartError) throw cartError;

        this.userCart = {};
        cartData?.forEach(item => {
            if (item.products) {
                this.userCart[item.product_id] = {
                    name: item.products.name,
                    quantity: item.quantity || 1
                };
            }
        });

        // Load Favorites
        const { data: favData, error: favError } = await supabase
            .from('favorites')
            .select('product_id, products(name)')
            .eq('user_id', this.currentUser.id);

        if (favError) throw favError;

        this.userFavorites = {};
        favData?.forEach(item => {
            if (item.products) {
                this.userFavorites[item.product_id] = item.products.name || 'Item';
            }
        });

        // Update navbar counts immediately
        this.updateCartCount();
        this.updateFavoritesCount();

        // === REALTIME SUBSCRIPTIONS (Makes counts update instantly!) ===
        // Unsubscribe old channels if exist
        if (this.cartChannel) supabase.removeChannel(this.cartChannel);
        if (this.favChannel) supabase.removeChannel(this.favChannel);

        // Subscribe to cart changes
        this.cartChannel = supabase
            .channel('cart-changes')
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'cart_items',
                filter: `user_id=eq.${this.currentUser.id}`
            }, () => {
                // Reload cart on any change (insert/update/delete)
                this.loadUserData(); // Will refresh counts
            })
            .subscribe();

        // Subscribe to favorites changes
        this.favChannel = supabase
            .channel('favorites-changes')
            .on('postgres_changes', {
                event: '*',
                schema: 'public',
                table: 'favorites',
                filter: `user_id=eq.${this.currentUser.id}`
            }, () => {
                this.loadUserData(); // Refresh favorites count
            })
            .subscribe();

    } catch (error) {
        console.error('Error loading user data:', error);
        // Fallback to localStorage
        this.loadLocalStorageData();
        this.updateCartCount();
        this.updateFavoritesCount();
    }
}

    loadLocalStorageData() {
        this.userCart = JSON.parse(localStorage.getItem('cart')) || {};
        this.userFavorites = JSON.parse(localStorage.getItem('favorites')) || {};
    }

    async updateNavigationState() {
  const dropdownMenu = document.querySelector('#profile-dropdown-menu');
  if (!dropdownMenu) return;

  if (this.currentUser) {
    const isAdmin = await this.checkAdminStatus();
    const emailPart = this.currentUser.email?.split('@')[0] || 'User';

    dropdownMenu.innerHTML = `
      <li><a class="dropdown-item" href="profile.html">
        <i class="fas fa-user me-2"></i> My Profile (${emailPart})
      </a></li>
      ${isAdmin ? `
      <li><a class="dropdown-item" href="admin-basic.html">
        <i class="fas fa-cog me-2"></i> Admin Dashboard
      </a></li>` : ''}
      <li><hr class="dropdown-divider"></li>
      <li><a class="dropdown-item text-danger" href="#" onclick="navigationManager.logout()">
        <i class="fas fa-sign-out-alt me-2"></i> Logout
      </a></li>
    `;
  } else {
    dropdownMenu.innerHTML = `
      <li id="auth-links">
        <a class="dropdown-item" href="signup.html">
          <i class="fas fa-sign-in-alt me-2"></i> Login / Sign Up
        </a>
      </li>
    `;
  }

  // Update counts
  this.updateCartCount();
  this.updateFavoritesCount();
}

    async checkAdminStatus() {
        if (!this.currentUser) return false;
        
        try {
            const { data, error } = await supabase
                .from('admin_roles')
                .select('role')
                .eq('user_id', this.currentUser.id)
                .eq('is_active', true)
                .maybeSingle();
            
            if (error && error.code !== 'PGRST116') {
            console.error('Admin check error:', error);
            return false;
        }

        return !!data; // true if row exists
    } catch (err) {
        console.error('Admin check failed:', err);
        return false;
    }
}

    updateCartCount() {
        let totalItems = 0;
        for (let productId in this.userCart) {
            totalItems += this.userCart[productId].quantity || 1;
        }
        
        const cartCountElements = document.querySelectorAll('#cart-count');
        cartCountElements.forEach(element => {
            if (element) element.textContent = totalItems;
        });
    }

    updateFavoritesCount() {
        const favoritesCount = Object.keys(this.userFavorites).length;
        const favoritesCountElements = document.querySelectorAll('#favorites-count');
        favoritesCountElements.forEach(element => {
            if (element) element.textContent = favoritesCount;
        });
    }

    async logout() {
    if (confirm('Are you sure you want to logout?')) {
        // Remove realtime channels
        if (this.cartChannel) await supabase.removeChannel(this.cartChannel);
        if (this.favChannel) await supabase.removeChannel(this.favChannel);

        await authHelper.signOut();
        this.currentUser = null;
        this.userCart = {};
        this.userFavorites = {};

        this.updateNavigationState();
        this.updateCartCount();
        this.updateFavoritesCount();

        window.location.href = 'signup.html';
    }
}
}

// Global navigation manager
window.navigationManager = new NavigationManager();

// Initialize on page load
document.addEventListener('DOMContentLoaded', function() {
    // Add a small delay to ensure all scripts are loaded
    setTimeout(() => {
        if (window.authHelper && window.dbHelper) {
            navigationManager.initialize();
        }
    }, 100);
});
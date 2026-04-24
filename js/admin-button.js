// admin-button.js - FINAL VERSION FOR YOUR PROJECT

(async function () {
  'use strict';

  // Wait for DOM to be ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAdminButton);
  } else {
    initAdminButton();
  }

  async function initAdminButton() {
    // Wait for auth to initialize
    await new Promise(resolve => setTimeout(resolve, 800));

    let currentUser = null;

    // Get current user
    if (typeof authHelper !== 'undefined' && authHelper.getCurrentUser) {
      currentUser = await authHelper.getCurrentUser();
    } else if (typeof supabase !== 'undefined') {
      const { data: { user } } = await supabase.auth.getUser();
      currentUser = user;
    }

    if (!currentUser) {
      return; // Not logged in
    }

    // Check if user is admin
    const isAdmin = await checkAdminRole(currentUser.id);
    if (!isAdmin) {
      return; // Not admin
    }

    console.log('Admin detected — adding Admin Dashboard link');

    // Find the dropdown menu (from your navbar.html)
    const dropdownMenu = document.querySelector('#profile-dropdown-menu');
    if (!dropdownMenu) {
      console.warn('Admin button: Dropdown menu not found');
      return;
    }

    // Check if already added
    if (dropdownMenu.querySelector('.admin-dashboard-link')) {
      return;
    }

    // Create Admin Dashboard link
    const adminLink = document.createElement('li');
    adminLink.innerHTML = `
      <a class="dropdown-item admin-dashboard-link text-danger fw-bold" href="admin-basic.html">
        <i class="fas fa-shield-halved me-2"></i> Admin Dashboard
      </a>
    `;
    
    // Insert before the divider (or at the top if no divider)
    const divider = dropdownMenu.querySelector('hr.dropdown-divider');
    if (divider) {
      dropdownMenu.insertBefore(adminLink, divider);
    } else {
      dropdownMenu.insertBefore(adminLink, dropdownMenu.querySelector('#auth-links'));
    }

    // Optional: Add visual flair
    injectAdminStyles();
  }

  async function checkAdminRole(userId) {
    try {
      const { data, error } = await supabase
        .from('admin_roles')
        .select('id')
        .eq('user_id', userId)
        .eq('is_active', true)
        .maybeSingle();

      if (error && error.code !== 'PGRST116') { // PGRST116 = no row
        console.error('Admin role check error:', error);
        return false;
      }

      return !!data;
    } catch (err) {
      console.error('Admin role check failed:', err);
      return false;
    }
  }

  function injectAdminStyles() {
    if (document.getElementById('admin-button-styles')) return;

    const styles = `
      .admin-dashboard-link {
        background: linear-gradient(90deg, rgba(220,53,69,0.1), transparent);
        border-left: 4px solid #dc3545;
        font-weight: 600 !important;
      }
      .admin-dashboard-link:hover {
        background: rgba(220,53,69,0.15) !important;
      }
      .admin-dashboard-link i {
        color: #dc3545;
      }
    `;

    const styleSheet = document.createElement('style');
    styleSheet.id = 'admin-button-styles';
    styleSheet.textContent = styles;
    document.head.appendChild(styleSheet);
  }
})();
// admin-basic.js - Enhanced with AI Pattern Generation

let currentUser = null;
let allProducts = [];
let allOrders = [];
let allCustomRequests = [];

// API Configuration
const API_BASE_URL = 'http://127.0.0.1:8000';

document.addEventListener('DOMContentLoaded', async () => {
  currentUser = await authHelper.getCurrentUser();

  if (!currentUser) {
    alert('Please log in as admin');
    window.location.href = 'signup.html';
    return;
  }

  // Check if user is admin
  const isAdmin = await checkAdminRole(currentUser.id);
  if (!isAdmin) {
    alert('Access denied. Admin privileges required.');
    window.location.href = 'signup.html';
    return;
  }

  // Display admin email
  document.getElementById('admin-email').textContent = currentUser.email;

  // Load initial data
  await loadDashboardStats();
  await loadRecentOrders();

  // Setup navigation
  setupSidebarNavigation();

  // Check API health
  checkAPIHealth();
});

async function checkAdminRole(userId) {
  try {
    const { data, error } = await supabase
      .from('admin_roles')
      .select('role, is_active')
      .eq('user_id', userId)
      .eq('is_active', true)
      .single();

    if (error && error.code !== 'PGRST116') {
      console.error('Admin check error:', error);
      return false;
    }

    return !!data;
  } catch (err) {
    console.error('Admin role check failed:', err);
    return false;
  }
}

async function checkAPIHealth() {
  try {
    const response = await fetch(`${API_BASE_URL}/health`);
    const data = await response.json();
    
    if (data.status === 'healthy') {
      console.log('✓ AI API is healthy');
      console.log('Models available:', data.models);
      
      // Show AI status indicator
      showAIStatus(data.models);
    } else {
      console.warn('⚠ AI API health check failed');
    }
  } catch (error) {
    console.error('AI API not reachable:', error);
    showAIStatus({ clip: false, ollama: false });
  }
}

function showAIStatus(models) {
  // Add AI status indicator to sidebar
  const sidebar = document.querySelector('.sidebar');
  const statusHTML = `
    <div style="padding: 15px; border-top: 1px solid #495057; margin-top: auto;">
      <small style="color: #adb5bd;">AI Status:</small><br>
      <small style="color: ${models.clip ? '#28a745' : '#dc3545'};">
        ${models.clip ? '✓' : '✗'} CLIP Model
      </small><br>
      <small style="color: ${models.ollama ? '#28a745' : '#dc3545'};">
        ${models.ollama ? '✓' : '✗'} Ollama/Mistral
      </small>
    </div>
  `;
  
  // Remove existing status if any
  const existingStatus = sidebar.querySelector('.ai-status');
  if (existingStatus) existingStatus.remove();
  
  const statusDiv = document.createElement('div');
  statusDiv.className = 'ai-status';
  statusDiv.innerHTML = statusHTML;
  sidebar.appendChild(statusDiv);
}

function setupSidebarNavigation() {
  document.querySelectorAll('.sidebar a[data-target]').forEach(link => {
    link.addEventListener('click', async (e) => {
      e.preventDefault();
      
      // Update active state
      document.querySelectorAll('.sidebar a').forEach(a => a.classList.remove('active'));
      link.classList.add('active');
      
      // Hide all sections
      document.querySelectorAll('.content-section').forEach(section => {
        section.style.display = 'none';
      });
      
      // Show target section
      const target = link.dataset.target;
      const section = document.getElementById(target);
      if (section) section.style.display = 'block';
      
      // Load data for section
      switch(target) {
        case 'dashboard':
          await loadDashboardStats();
          await loadRecentOrders();
          break;
        case 'products':
          await loadProducts();
          break;
        case 'orders':
          await loadAllOrders();
          break;
        case 'contact-messages':
          await loadContactMessages();
          break;
        case 'custom-requests':
          await loadCustomRequests();
          break;
      }
    });
  });
}

async function loadDashboardStats() {
  try {
    // Load products count
    const { count: productsCount } = await supabase
      .from('products')
      .select('*', { count: 'exact', head: true });
    
    // Load orders count and revenue
    const { data: orders } = await supabase
      .from('orders')
      .select('total_amount');
    
    const ordersCount = orders?.length || 0;
    const revenue = orders?.reduce((sum, order) => sum + parseFloat(order.total_amount), 0) || 0;
    
    // Load unique customers
    const { data: uniqueCustomers } = await supabase
      .from('orders')
      .select('user_id');
    
    const customersCount = new Set(uniqueCustomers?.map(o => o.user_id)).size;
    
    // Update stats
    document.getElementById('stat-products').textContent = productsCount || 0;
    document.getElementById('stat-orders').textContent = ordersCount;
    document.getElementById('stat-revenue').textContent = `$${revenue.toFixed(2)}`;
    document.getElementById('stat-customers').textContent = customersCount;
  } catch (error) {
    console.error('Error loading stats:', error);
  }
}

async function loadRecentOrders() {
  try {
    const { data, error } = await supabase
      .from('orders')
      .select('id, total_amount, status, created_at, profiles(full_name, email)')
      .order('created_at', { ascending: false })
      .limit(5);
    
    if (error) throw error;
    
    const tbody = document.getElementById('recent-orders');
    if (data.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="text-center py-4">No orders yet</td></tr>';
      return;
    }
    
    tbody.innerHTML = data.map(order => `
      <tr>
        <td>#${order.id}</td>
        <td>${order.profiles?.full_name || order.profiles?.email || 'Guest'}</td>
        <td>$${parseFloat(order.total_amount).toFixed(2)}</td>
        <td><span class="status-badge bg-${getStatusColor(order.status)}">${order.status}</span></td>
        <td>${new Date(order.created_at).toLocaleDateString()}</td>
      </tr>
    `).join('');
  } catch (error) {
    console.error('Error loading recent orders:', error);
  }
}

async function loadProducts() {
  try {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .order('id');
    
    if (error) throw error;
    
    allProducts = data || [];
    renderProductsTable();
  } catch (error) {
    console.error('Error loading products:', error);
  }
}

function renderProductsTable() {
  const tbody = document.getElementById('products-table');
  if (allProducts.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="text-center py-4">No products found</td></tr>';
    return;
  }
  
  tbody.innerHTML = allProducts.map(product => `
    <tr>
      <td><img src="${product.image_url}" class="product-img"></td>
      <td>${product.name}</td>
      <td>${product.category}</td>
      <td>$${parseFloat(product.price).toFixed(2)}</td>
      <td>${product.stock_quantity || 0}</td>
      <td><span class="status-badge bg-${product.is_active ? 'success' : 'secondary'}">${product.is_active ? 'Active' : 'Inactive'}</span></td>
      <td>
        <button class="btn btn-sm btn-primary btn-action" onclick="editProduct(${product.id})">
          <i class="fas fa-edit"></i> Edit
        </button>
        <button class="btn btn-sm btn-danger btn-action" onclick="deleteProduct(${product.id})">
          <i class="fas fa-trash"></i>
        </button>
      </td>
    </tr>
  `).join('');
}

async function loadCustomRequests() {
  try {
    const { data, error } = await supabase
      .from('custom_requests')
      .select('*, profiles(full_name, email)')
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    
    allCustomRequests = data || [];
    renderCustomRequestsTable();
  } catch (error) {
    console.error('Error loading custom requests:', error);
  }
}

function renderCustomRequestsTable() {
  const tbody = document.getElementById('custom-requests-table');
  if (allCustomRequests.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8" class="text-center py-4">No custom requests found</td></tr>';
    return;
  }
  
  tbody.innerHTML = allCustomRequests.map(request => `
    <tr>
      <td>#${request.id}</td>
      <td>${request.profiles?.full_name || request.profiles?.email || 'Guest'}</td>
      <td>${truncateText(request.description, 50)}</td>
      <td>
        ${request.image_url ? `<img src="${request.image_url}" class="product-img" onclick="viewImage('${request.image_url}')">` : 'No image'}
      </td>
      <td><span class="status-badge bg-${getStatusColor(request.status)}">${request.status || 'pending'}</span></td>
      <td>${request.price ? '$' + parseFloat(request.price).toFixed(2) : 'Not set'}</td>
      <td>${request.admin_response || 'No response'}</td>
      <td>
        <button class="btn btn-sm btn-info btn-action mb-1" onclick="generateAIPattern(${request.id})" ${!request.image_url ? 'disabled' : ''}>
          <i class="fas fa-magic"></i> Generate Pattern
        </button>
        <button class="btn btn-sm btn-primary btn-action mb-1" onclick="respondToRequest(${request.id})">
          <i class="fas fa-reply"></i> Respond
        </button>
        ${request.generated_pattern ? `
          <button class="btn btn-sm btn-success btn-action mb-1" onclick="viewGeneratedPattern(${request.id})">
            <i class="fas fa-file-alt"></i> View Pattern
          </button>
        ` : ''}
      </td>
    </tr>
  `).join('');
}

// 🎯 AI PATTERN GENERATION FUNCTION
async function generateAIPattern(requestId) {
  const request = allCustomRequests.find(r => r.id === requestId);
  if (!request) {
    alert('Request not found');
    return;
  }
  
  if (!request.image_url) {
    alert('No image attached to this request');
    return;
  }
  
  // Show loading state
  const btn = event.target;
  const originalHTML = btn.innerHTML;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Generating...';
  btn.disabled = true;
  
  try {
    // Call AI API
    const response = await fetch(`${API_BASE_URL}/generate-pattern/${requestId}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      }
    });
    
    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.detail || 'Pattern generation failed');
    }
    
    const result = await response.json();
    
    if (result.success) {
      alert('Pattern generated successfully!');
      
      // Show the pattern
      showPatternModal(result.pattern, request.description, result.visual_analysis);
      
      // Reload custom requests to show updated status
      await loadCustomRequests();
    } else {
      throw new Error('Pattern generation failed');
    }
    
  } catch (error) {
    console.error('Error generating pattern:', error);
    alert(`Error generating pattern: ${error.message}\n\nMake sure:\n1. Backend is running (python -m uvicorn main:app --reload)\n2. Ollama is installed and running\n3. Mistral model is downloaded (ollama pull mistral)`);
  } finally {
    btn.innerHTML = originalHTML;
    btn.disabled = false;
  }
}

function showPatternModal(pattern, description, visualAnalysis) {
  // Create modal if it doesn't exist
  let modal = document.getElementById('pattern-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'pattern-modal';
    modal.className = 'modal fade';
    modal.innerHTML = `
      <div class="modal-dialog modal-xl">
        <div class="modal-content">
          <div class="modal-header bg-primary text-white">
            <h5 class="modal-title">
              <i class="fas fa-magic me-2"></i>Generated Crochet Pattern
            </h5>
            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body">
            <div class="alert alert-info">
              <strong>Request:</strong> <span id="pattern-description"></span>
            </div>
            <div class="alert alert-success">
              <strong>Visual Analysis:</strong> <span id="pattern-visual-analysis"></span>
            </div>
            <div class="card">
              <div class="card-body">
                <pre id="pattern-content" style="white-space: pre-wrap; font-family: 'Courier New', monospace;"></pre>
              </div>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-secondary" data-bs-dismiss="modal">Close</button>
            <button class="btn btn-primary" onclick="copyPatternToClipboard()">
              <i class="fas fa-copy me-2"></i>Copy Pattern
            </button>
            <button class="btn btn-success" onclick="downloadPattern()">
              <i class="fas fa-download me-2"></i>Download as TXT
            </button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
  }
  
  // Update modal content
  document.getElementById('pattern-description').textContent = description;
  document.getElementById('pattern-visual-analysis').textContent = visualAnalysis;
  document.getElementById('pattern-content').textContent = pattern;
  
  // Show modal
  const bsModal = new bootstrap.Modal(modal);
  bsModal.show();
}

function copyPatternToClipboard() {
  const patternText = document.getElementById('pattern-content').textContent;
  navigator.clipboard.writeText(patternText).then(() => {
    alert('Pattern copied to clipboard!');
  });
}

function downloadPattern() {
  const patternText = document.getElementById('pattern-content').textContent;
  const description = document.getElementById('pattern-description').textContent;
  
  const blob = new Blob([`Crochet Pattern\n\nRequest: ${description}\n\n${patternText}`], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `crochet-pattern-${Date.now()}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

async function viewGeneratedPattern(requestId) {
  const request = allCustomRequests.find(r => r.id === requestId);
  if (!request || !request.generated_pattern) {
    alert('No pattern found');
    return;
  }
  
  showPatternModal(
    request.generated_pattern,
    request.description,
    'Previously generated pattern'
  );
}

async function respondToRequest(requestId) {
  const request = allCustomRequests.find(r => r.id === requestId);
  if (!request) return;
  
  const response = prompt('Enter your response to the customer:', request.admin_response || '');
  if (response === null) return;
  
  const price = prompt('Set price (optional, enter number only):', request.price || '');
  
  try {
    const updates = {
      admin_response: response,
      status: 'in_review'
    };
    
    if (price && !isNaN(parseFloat(price))) {
      updates.price = parseFloat(price);
      updates.status = 'priced';
    }
    
    const { error } = await supabase
      .from('custom_requests')
      .update(updates)
      .eq('id', requestId);
    
    if (error) throw error;
    
    alert('Response sent successfully!');
    await loadCustomRequests();
  } catch (error) {
    console.error('Error responding to request:', error);
    alert('Error sending response');
  }
}

async function loadContactMessages() {
  try {
    const { data, error } = await supabase
      .from('contact_messages')
      .select('*')
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    
    const tbody = document.getElementById('contact-messages-table');
    if (!data || data.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4">No messages found</td></tr>';
      return;
    }
    
    tbody.innerHTML = data.map(msg => `
      <tr>
        <td>#${msg.id}</td>
        <td>${msg.name}</td>
        <td>${msg.email}</td>
        <td>${msg.subject}</td>
        <td>${truncateText(msg.message, 50)}</td>
        <td>${new Date(msg.created_at).toLocaleDateString()}</td>
      </tr>
    `).join('');
  } catch (error) {
    console.error('Error loading contact messages:', error);
  }
}

async function loadAllOrders() {
  try {
    const { data, error } = await supabase
      .from('orders')
      .select('id, total_amount, status, created_at, profiles(full_name, email)')
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    
    allOrders = data || [];
    renderOrdersTable();
  } catch (error) {
    console.error('Error loading orders:', error);
  }
}

function renderOrdersTable() {
  const tbody = document.getElementById('orders-table');
  if (allOrders.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4">No orders found</td></tr>';
    return;
  }
  
  tbody.innerHTML = allOrders.map(order => `
    <tr>
      <td>#${order.id}</td>
      <td>${order.profiles?.full_name || order.profiles?.email || 'Guest'}</td>
      <td>$${parseFloat(order.total_amount).toFixed(2)}</td>
      <td><span class="status-badge bg-${getStatusColor(order.status)}">${order.status}</span></td>
      <td>${new Date(order.created_at).toLocaleDateString()}</td>
      <td>
        <button class="btn btn-sm btn-info btn-action" onclick="updateOrderStatus(${order.id})">
          <i class="fas fa-edit"></i> Update Status
        </button>
      </td>
    </tr>
  `).join('');
}

async function updateOrderStatus(orderId) {
  const newStatus = prompt('Enter new status (pending/processing/shipped/delivered):', '');
  if (!newStatus) return;
  
  const validStatuses = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];
  if (!validStatuses.includes(newStatus.toLowerCase())) {
    alert('Invalid status. Use: pending, processing, shipped, delivered, or cancelled');
    return;
  }
  
  try {
    const { error } = await supabase
      .from('orders')
      .update({ status: newStatus.toLowerCase() })
      .eq('id', orderId);
    
    if (error) throw error;
    
    alert('Order status updated!');
    await loadAllOrders();
  } catch (error) {
    console.error('Error updating order status:', error);
    alert('Error updating status');
  }
}

// Product Modal Functions
function editProduct(productId) {
  const product = allProducts.find(p => p.id === productId);
  if (!product) return;
  
  document.getElementById('product-id').value = product.id;
  document.getElementById('product-name').value = product.name;
  document.getElementById('product-category').value = product.category;
  document.getElementById('product-price').value = product.price;
  document.getElementById('product-stock').value = product.stock_quantity || 0;
  document.getElementById('product-image').value = product.image_url;
  document.getElementById('product-active').checked = product.is_active;
  document.getElementById('image-preview').src = product.image_url;
  
  const modal = new bootstrap.Modal(document.getElementById('productModal'));
  modal.show();
}

async function saveProduct() {
  const productId = document.getElementById('product-id').value;
  const productData = {
    name: document.getElementById('product-name').value,
    category: document.getElementById('product-category').value,
    price: parseFloat(document.getElementById('product-price').value),
    stock_quantity: parseInt(document.getElementById('product-stock').value),
    image_url: document.getElementById('product-image').value,
    is_active: document.getElementById('product-active').checked
  };
  
  try {
    let error;
    if (productId) {
      // Update existing
      ({ error } = await supabase
        .from('products')
        .update(productData)
        .eq('id', productId));
    } else {
      // Create new
      ({ error } = await supabase
        .from('products')
        .insert(productData));
    }
    
    if (error) throw error;
    
    alert('Product saved successfully!');
    bootstrap.Modal.getInstance(document.getElementById('productModal')).hide();
    await loadProducts();
  } catch (error) {
    console.error('Error saving product:', error);
    alert('Error saving product');
  }
}

async function deleteProduct(productId) {
  if (!confirm('Are you sure you want to delete this product?')) return;
  
  try {
    const { error } = await supabase
      .from('products')
      .delete()
      .eq('id', productId);
    
    if (error) throw error;
    
    alert('Product deleted!');
    await loadProducts();
  } catch (error) {
    console.error('Error deleting product:', error);
    alert('Error deleting product');
  }
}

// Image preview
document.getElementById('product-image')?.addEventListener('input', (e) => {
  const url = e.target.value;
  if (url) {
    document.getElementById('image-preview').src = url;
  }
});

// Utility functions
function getStatusColor(status) {
  const colors = {
    pending: 'warning',
    processing: 'info',
    shipped: 'primary',
    delivered: 'success',
    cancelled: 'danger',
    in_review: 'info',
    priced: 'primary',
    completed: 'success',
    pattern_generated: 'success'
  };
  return colors[status] || 'secondary';
}

function truncateText(text, maxLength) {
  if (!text) return '';
  return text.length > maxLength ? text.substring(0, maxLength) + '...' : text;
}

function viewImage(url) {
  window.open(url, '_blank');
}

async function logout() {
  await authHelper.signOut();
  window.location.href = 'signup.html';
}

// Make functions available globally
window.generateAIPattern = generateAIPattern;
window.viewGeneratedPattern = viewGeneratedPattern;
window.respondToRequest = respondToRequest;
window.updateOrderStatus = updateOrderStatus;
window.editProduct = editProduct;
window.saveProduct = saveProduct;
window.deleteProduct = deleteProduct;
window.viewImage = viewImage;
window.logout = logout;
// Complete Cart Implementation
let currentUser = null;
let cartItems = [];
let cartTotal = 0;

document.addEventListener('DOMContentLoaded', async function() {
    await initializeCart();
});

async function initializeCart() {
    try {
        currentUser = await auth.getCurrentUser();
        
        if (!currentUser) {
            showMessage('Please login to view your cart', 'warning');
            setTimeout(() => window.location.href = 'signup.html', 2000);
            return;
        }

        await loadCartItems();
        setupEventListeners();
        
        if (typeof initializeNavigation === 'function') {
            initializeNavigation();
        }
    } catch (error) {
        console.error('Error initializing cart:', error);
        showMessage('Error loading cart. Please refresh.', 'error');
    }
}

async function loadCartItems() {
    try {
        showLoading(true);

        const { data, error } = await supabase
            .from('cart_items')
            .select(`
                id,
                quantity,
                created_at,
                product_id,
                products (
                    id,
                    name,
                    description,
                    price,
                    image_url,
                    stock_quantity,
                    is_active
                )
            `)
            .eq('user_id', currentUser.id)
            .order('created_at', { ascending: false });

        if (error) throw error;

        cartItems = data || [];
        renderCartItems();
        updateCartSummary();
    } catch (error) {
        console.error('Error loading cart items:', error);
        showMessage('Error loading cart items', 'error');
    } finally {
        showLoading(false);
    }
}

function renderCartItems() {
    const cartContainer = document.getElementById('cart-items-container');
    const emptyCartMessage = document.getElementById('empty-cart-message');
    const cartSummary = document.getElementById('cart-summary');

    if (!cartContainer) return;

    if (cartItems.length === 0) {
        cartContainer.innerHTML = '';
        if (emptyCartMessage) emptyCartMessage.style.display = 'block';
        if (cartSummary) cartSummary.style.display = 'none';
        return;
    }

    if (emptyCartMessage) emptyCartMessage.style.display = 'none';
    if (cartSummary) cartSummary.style.display = 'block';

    cartContainer.innerHTML = cartItems.map(item => {
        const product = item.products;
        if (!product) return '';

        const itemTotal = (product.price * item.quantity).toFixed(2);
        const isOutOfStock = product.stock_quantity < 1 || !product.is_active;

        return `
            <div class="cart-item" data-cart-id="${item.id}">
                <div class="cart-item-image">
                    <img src="${product.image_url || 'images/placeholder.jpg'}" alt="${product.name}">
                    ${isOutOfStock ? '<div class="out-of-stock-badge">Out of Stock</div>' : ''}
                </div>
                <div class="cart-item-details">
                    <h3>${product.name}</h3>
                    <p class="cart-item-price">$${product.price}</p>
                </div>
                <div class="cart-item-quantity">
                    <button class="quantity-btn" onclick="updateQuantity(${item.id}, ${item.quantity - 1})" 
                            ${item.quantity <= 1 || isOutOfStock ? 'disabled' : ''}>
                        <i class="fas fa-minus"></i>
                    </button>
                    <input type="number" value="${item.quantity}" min="1" max="${product.stock_quantity}" 
                           onchange="updateQuantity(${item.id}, this.value)" ${isOutOfStock ? 'disabled' : ''}>
                    <button class="quantity-btn" onclick="updateQuantity(${item.id}, ${item.quantity + 1})" 
                            ${item.quantity >= product.stock_quantity || isOutOfStock ? 'disabled' : ''}>
                        <i class="fas fa-plus"></i>
                    </button>
                </div>
                <div class="cart-item-total">
                    <p class="item-total">$${itemTotal}</p>
                </div>
                <div class="cart-item-actions">
                    <button class="remove-btn" onclick="removeFromCart(${item.id})">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

async function updateQuantity(cartItemId, newQuantity) {
    try {
        newQuantity = parseInt(newQuantity);
        if (newQuantity < 1) {
            showMessage('Quantity must be at least 1', 'warning');
            return;
        }

        const cartItem = cartItems.find(item => item.id === cartItemId);
        if (!cartItem) return;

        const product = cartItem.products;
        
        if (newQuantity > product.stock_quantity) {
            showMessage(`Only ${product.stock_quantity} items available`, 'warning');
            return;
        }

        const { error } = await supabase
            .from('cart_items')
            .update({ quantity: newQuantity })
            .eq('id', cartItemId)
            .eq('user_id', currentUser.id);

        if (error) throw error;

        cartItem.quantity = newQuantity;
        renderCartItems();
        updateCartSummary();
        showMessage('Cart updated', 'success');
    } catch (error) {
        console.error('Error updating quantity:', error);
        showMessage('Error updating quantity', 'error');
    }
}

async function removeFromCart(cartItemId) {
    try {
        if (!confirm('Remove this item from cart?')) return;

        const { error } = await supabase
            .from('cart_items')
            .delete()
            .eq('id', cartItemId)
            .eq('user_id', currentUser.id);

        if (error) throw error;

        cartItems = cartItems.filter(item => item.id !== cartItemId);
        renderCartItems();
        updateCartSummary();
        updateCartCount();
        showMessage('Item removed from cart', 'success');
    } catch (error) {
        console.error('Error removing item:', error);
        showMessage('Error removing item', 'error');
    }
}

function updateCartSummary() {
    let subtotal = 0;

    cartItems.forEach(item => {
        if (item.products && item.products.is_active) {
            subtotal += item.products.price * item.quantity;
        }
    });

    const tax = subtotal * 0.1;
    const shipping = subtotal > 50 ? 0 : 5.99;
    const total = subtotal + tax + shipping;

    cartTotal = total;

    const subtotalEl = document.getElementById('cart-subtotal');
    const taxEl = document.getElementById('cart-tax');
    const shippingEl = document.getElementById('cart-shipping');
    const totalEl = document.getElementById('cart-total');

    if (subtotalEl) subtotalEl.textContent = `$${subtotal.toFixed(2)}`;
    if (taxEl) taxEl.textContent = `$${tax.toFixed(2)}`;
    if (shippingEl) shippingEl.textContent = shipping === 0 ? 'FREE' : `$${shipping.toFixed(2)}`;
    if (totalEl) totalEl.textContent = `$${total.toFixed(2)}`;

    updateCartCount();
}

async function updateCartCount() {
    try {
        const { count, error } = await supabase
            .from('cart_items')
            .select('*', { count: 'exact', head: true })
            .eq('user_id', currentUser.id);

        if (error) throw error;

        const badge = document.querySelector('.cart-count');
        if (badge) {
            badge.textContent = count || 0;
            badge.style.display = count > 0 ? 'block' : 'none';
        }
    } catch (error) {
        console.error('Error updating cart count:', error);
    }
}

async function proceedToCheckout() {
    try {
        if (cartItems.length === 0) {
            showMessage('Your cart is empty', 'warning');
            return;
        }

        const outOfStockItems = cartItems.filter(item => 
            !item.products.is_active || item.products.stock_quantity < item.quantity
        );

        if (outOfStockItems.length > 0) {
            showMessage('Some items are out of stock. Please remove them.', 'warning');
            return;
        }

        showCheckoutModal();
    } catch (error) {
        console.error('Error proceeding to checkout:', error);
    }
}

function showCheckoutModal() {
    const modal = document.getElementById('checkout-modal');
    if (modal) {
        modal.style.display = 'block';
        loadUserAddress();
    }
}

function hideCheckoutModal() {
    const modal = document.getElementById('checkout-modal');
    if (modal) modal.style.display = 'none';
}

async function loadUserAddress() {
    try {
        const { data, error } = await supabase
            .from('profiles')
            .select('address, phone')
            .eq('id', currentUser.id)
            .single();

        if (error) throw error;

        if (data && data.address) {
            document.getElementById('checkout-address').value = data.address.street || '';
            document.getElementById('checkout-city').value = data.address.city || '';
            document.getElementById('checkout-state').value = data.address.state || '';
            document.getElementById('checkout-zip').value = data.address.zip || '';
        }

        if (data && data.phone) {
            document.getElementById('checkout-phone').value = data.phone || '';
        }
    } catch (error) {
        console.error('Error loading address:', error);
    }
}

async function placeOrder() {
    try {
        const address = document.getElementById('checkout-address').value.trim();
        const city = document.getElementById('checkout-city').value.trim();
        const state = document.getElementById('checkout-state').value.trim();
        const zip = document.getElementById('checkout-zip').value.trim();
        const phone = document.getElementById('checkout-phone').value.trim();
        const paymentMethod = document.querySelector('input[name="payment-method"]:checked')?.value;

        if (!address || !city || !state || !zip || !phone) {
            showMessage('Please fill in all shipping details', 'warning');
            return;
        }

        if (!paymentMethod) {
            showMessage('Please select a payment method', 'warning');
            return;
        }

        showLoading(true);

        const shippingAddress = { street: address, city, state, zip, phone };

        const { data: order, error: orderError } = await supabase
            .from('orders')
            .insert({
                user_id: currentUser.id,
                total_amount: cartTotal,
                status: 'pending',
                shipping_address: shippingAddress,
                payment_method: paymentMethod
            })
            .select()
            .single();

        if (orderError) throw orderError;

        const orderItems = cartItems.map(item => ({
            order_id: order.id,
            product_id: item.product_id,
            quantity: item.quantity,
            price: item.products.price
        }));

        const { error: itemsError } = await supabase
            .from('order_items')
            .insert(orderItems);

        if (itemsError) throw itemsError;

        for (const item of cartItems) {
            const newStock = item.products.stock_quantity - item.quantity;
            await supabase
                .from('products')
                .update({ stock_quantity: newStock })
                .eq('id', item.product_id);
        }

        await supabase
            .from('cart_items')
            .delete()
            .eq('user_id', currentUser.id);

        hideCheckoutModal();
        showMessage('Order placed successfully! Order ID: #' + order.id, 'success');

        setTimeout(() => {
            window.location.href = 'profile.html?tab=orders';
        }, 2000);

    } catch (error) {
        console.error('Error placing order:', error);
        showMessage('Error placing order. Please try again.', 'error');
    } finally {
        showLoading(false);
    }
}

function setupEventListeners() {
    const checkoutBtn = document.getElementById('checkout-btn');
    if (checkoutBtn) checkoutBtn.addEventListener('click', proceedToCheckout);

    const placeOrderBtn = document.getElementById('place-order-btn');
    if (placeOrderBtn) placeOrderBtn.addEventListener('click', placeOrder);

    const cancelCheckoutBtn = document.getElementById('cancel-checkout-btn');
    if (cancelCheckoutBtn) cancelCheckoutBtn.addEventListener('click', hideCheckoutModal);

    const modal = document.getElementById('checkout-modal');
    if (modal) {
        window.addEventListener('click', (e) => {
            if (e.target === modal) hideCheckoutModal();
        });
    }
}

function showLoading(show) {
    const loader = document.getElementById('cart-loader');
    const content = document.getElementById('cart-content');
    if (loader) loader.style.display = show ? 'flex' : 'none';
    if (content) content.style.display = show ? 'none' : 'block';
}

function showMessage(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
        <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i>
        <span>${message}</span>
    `;
    document.body.appendChild(toast);
    setTimeout(() => toast.classList.add('show'), 100);
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

window.updateQuantity = updateQuantity;
window.removeFromCart = removeFromCart;
window.proceedToCheckout = proceedToCheckout;
window.placeOrder = placeOrder;
window.hideCheckoutModal = hideCheckoutModal;

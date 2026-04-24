let currentUser = null;
let favoriteProducts = [];

document.addEventListener('DOMContentLoaded', async function() {
    await initializeFavorites();
});

async function initializeFavorites() {
    try {
        currentUser = await auth.getCurrentUser();
        
        if (!currentUser) {
            showMessage('Please login to view favorites', 'warning');
            setTimeout(() => window.location.href = 'signup.html', 2000);
            return;
        }

        await loadFavorites();
        
        if (typeof initializeNavigation === 'function') {
            initializeNavigation();
        }
    } catch (error) {
        console.error('Error initializing favorites:', error);
    }
}

async function loadFavorites() {
    try {
        showLoading(true);

        const { data, error } = await window.supabase
            .from('favorites')
            .select(`
                id,
                created_at,
                product_id,
                products (
                    id,
                    name,
                    description,
                    price,
                    image_url,
                    stock_quantity,
                    is_active,
                    category
                )
            `)
            .eq('user_id', currentUser.id)
            .order('created_at', { ascending: false });

        if (error) throw error;

        favoriteProducts = data || [];
        renderFavorites();
    } catch (error) {
        console.error('Error loading favorites:', error);
        showMessage('Error loading favorites', 'error');
    } finally {
        showLoading(false);
    }
}

function renderFavorites() {
    const favoritesGrid = document.getElementById('favorites-grid');
    const emptyMessage = document.getElementById('empty-favorites');

    if (!favoritesGrid) return;

    if (favoriteProducts.length === 0) {
        favoritesGrid.innerHTML = '';
        if (emptyMessage) emptyMessage.style.display = 'block';
        return;
    }

    if (emptyMessage) emptyMessage.style.display = 'none';

    favoritesGrid.innerHTML = favoriteProducts.map(fav => {
        const product = fav.products;
        if (!product) return '';

        return `
            <div class="product-card" data-favorite-id="${fav.id}">
                <div class="product-image-container">
                    <img src="${product.image_url || 'images/placeholder.jpg'}" 
                         alt="${product.name}" 
                         onclick="viewProduct(${product.id})">
                    ${product.stock_quantity < 1 ? '<div class="out-of-stock-badge">Out of Stock</div>' : ''}
                    <button class="remove-favorite-btn" onclick="removeFavorite(${fav.id})" title="Remove from favorites">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="product-info">
                    <h3 onclick="viewProduct(${product.id})">${product.name}</h3>
                    <p class="product-category">${product.category}</p>
                    <p class="product-price">$${parseFloat(product.price).toFixed(2)}</p>
                    <button class="btn-add-cart ${product.stock_quantity < 1 ? 'disabled' : ''}" 
                            onclick="addToCart(${product.id})" 
                            ${product.stock_quantity < 1 ? 'disabled' : ''}>
                        <i class="fas fa-shopping-cart"></i> Add to Cart
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

async function removeFavorite(favoriteId) {
    try {
        const { error } = await window.supabase
            .from('favorites')
            .delete()
            .eq('id', favoriteId)
            .eq('user_id', currentUser.id);

        if (error) throw error;

        favoriteProducts = favoriteProducts.filter(fav => fav.id !== favoriteId);
        renderFavorites();
        showMessage('Removed from favorites', 'success');
    } catch (error) {
        console.error('Error removing favorite:', error);
        showMessage('Error removing favorite', 'error');
    }
}

async function addToCart(productId) {
    try {
        const product = favoriteProducts.find(f => f.products.id === productId)?.products;
        if (!product || product.stock_quantity < 1) {
            showMessage('Product is out of stock', 'warning');
            return;
        }

        const { data: existingItem, error: checkError } = await supabase
            .from('cart_items')
            .select('id, quantity')
            .eq('user_id', currentUser.id)
            .eq('product_id', productId)
            .maybeSingle();

        if (checkError) throw checkError;

        if (existingItem) {
            const newQuantity = existingItem.quantity + 1;
            if (newQuantity > product.stock_quantity) {
                showMessage('Cannot add more. Stock limit reached', 'warning');
                return;
            }

            const { error: updateError } = await supabase
                .from('cart_items')
                .update({ quantity: newQuantity })
                .eq('id', existingItem.id);

            if (updateError) throw updateError;
            showMessage('Cart updated', 'success');
        } else {
            const { error: insertError } = await window.supabase
                .from('cart_items')
                .insert({
                    user_id: currentUser.id,
                    product_id: productId,
                    quantity: 1
                });

            if (insertError) throw insertError;
            showMessage('Added to cart', 'success');
        }

        updateCartCount();
    } catch (error) {
        console.error('Error adding to cart:', error);
        showMessage('Error adding to cart', 'error');
    }
}

async function updateCartCount() {
    try {
        const { count, error } = await window.supabase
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

function viewProduct(productId) {
    window.location.href = `product1.html?id=${productId}`;
}

function showLoading(show) {
    const loader = document.getElementById('favorites-loader');
    const grid = document.getElementById('favorites-grid');
    if (loader) loader.style.display = show ? 'flex' : 'none';
    if (grid) grid.style.display = show ? 'none' : 'grid';
}

function showMessage(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
        <i class="fas fa-${type === 'success' ? 'check-circle' : 'exclamation-circle'}"></i>
        <span>${message}</span>
    `;
    document.body.appendChild(toast);
    setTimeout(() => toast.classList.add('show'), 100);
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

window.removeFavorite = removeFavorite;
window.addToCart = addToCart;
window.viewProduct = viewProduct;

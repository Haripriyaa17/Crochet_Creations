// Complete shop.js file - Replace your entire shop.js with this

let currentUser = null;
let allProducts = [];
let userCart = {};
let userFavorites = {};
let currentSearchTerm = '';
let searchFilters = { category: '', minPrice: '', maxPrice: '', inStock: false };

// Initialize page
document.addEventListener('DOMContentLoaded', async function() {
    console.log('Shop initializing...');
    
    // Check auth state
    currentUser = await authHelper.getCurrentUser();
    console.log('Current user:', currentUser);
    
    // Load products from database
    await loadProducts();
    
    // If user is logged in, load their cart and favorites
    if (currentUser) {
        await loadUserCart();
        await loadUserFavorites();
    } else {
        loadLocalStorage();
    }
    
    // Set up event listeners
    setupEventListeners();
    
    // Initial display
    displayProducts('all');
    updateCartCount();
    updateFavoritesCount();
    
    console.log('Shop initialized successfully');
});

async function loadProducts() {
    try {
        const { data, error } = await supabase
            .from('products')
            .select('*')
            .eq('is_active', true);
        
        if (error) throw error;
        
        allProducts = data || [];
        console.log('Products loaded:', allProducts.length);
    } catch (error) {
        console.error('Error loading products:', error);
        // Fallback to static products if database fails
        allProducts = getStaticProducts();
    }
}

async function loadUserCart() {
    if (!currentUser) return;
    
    try {
        const { data, error } = await supabase
            .from('cart_items')
            .select(`
                *,
                products(name, price, image_url)
            `)
            .eq('user_id', currentUser.id);
        
        if (error) throw error;
        
        userCart = {};
        data?.forEach(item => {
            userCart[item.product_id] = {
                name: item.products.name,
                quantity: item.quantity,
                price: item.products.price
            };
        });
    } catch (error) {
        console.error('Error loading cart:', error);
    }
}

async function loadUserFavorites() {
    if (!currentUser) return;
    
    try {
        const { data, error } = await window.supabase
            .from('favorites')
            .select(`
                *,
                products(name)
            `)
            .eq('user_id', currentUser.id);
        
        if (error) throw error;
        
        userFavorites = {};
        data?.forEach(item => {
            userFavorites[item.product_id] = item.products.name;
        });
    } catch (error) {
        console.error('Error loading favorites:', error);
    }
}

function loadLocalStorage() {
    userCart = JSON.parse(localStorage.getItem('cart')) || {};
    userFavorites = JSON.parse(localStorage.getItem('favorites')) || {};
}

function displayProducts(category) {
    const container = document.querySelector('.products-container');
    if (!container) {
        console.error('Products container not found');
        return;
    }
    
    container.innerHTML = '';
    
    let productsToShow = allProducts;
    if (category !== 'all') {
        productsToShow = allProducts.filter(product => product.category === category);
    }
    
    productsToShow.forEach(product => {
        const productCard = createProductCard(product);
        container.appendChild(productCard);
    });
    
    updateFavoriteButtons();
}

function createProductCard(product) {
    const isInCart = userCart[product.id];
    const isFavorite = userFavorites[product.id];
    
    const card = document.createElement('div');
    card.className = 'product-card';
    card.dataset.productId = product.id;
    card.dataset.category = product.category;
    
    card.innerHTML = `
        <img src="${product.image_url}" alt="${product.name}" class="product-image">
        <div class="product-info">
            <h3 class="product-title">${product.name}</h3>
            <p class="product-price">$${parseFloat(product.price).toFixed(2)}</p>
            <button class="more-info-btn" onclick="window.showProductDetails('${product.id}')">
                <i class="fas fa-info-circle me-2"></i>More Info
            </button>
        </div>
        <button class="cart-btn" onclick="window.addToCart('${product.id}', '${product.name}', '${product.price}')">
            <i class="fas fa-shopping-cart"></i>
        </button>
        <button class="like-btn ${isFavorite ? 'active' : ''}" data-product-id="${product.id}" onclick="window.toggleFavorite('${product.id}', '${product.name}')">
            <i class="${isFavorite ? 'fas' : 'far'} fa-heart"></i>
        </button>
    `;
    
    return card;
}

async function addToCart(productId, productName, price) {
    console.log('Adding to cart:', productId);
    
    if (currentUser) {
        try {
            const { error } = await window.supabase
                .from('cart_items')
                .upsert({
                    user_id: currentUser.id,
                    product_id: parseInt(productId),
                    quantity: 1
                }, {
                    onConflict: 'user_id,product_id'
                });
            
            if (error) throw error;
            
            await loadUserCart();
            showAlert('Added to cart!', 'success');
        } catch (error) {
            console.error('Error adding to cart:', error);
            showAlert('Error adding to cart', 'error');
        }
    } else {
        if (userCart[productId]) {
            userCart[productId].quantity += 1;
        } else {
            userCart[productId] = {
                name: productName,
                quantity: 1,
                price: parseFloat(price)
            };
        }
        localStorage.setItem('cart', JSON.stringify(userCart));
        showAlert('Added to cart!', 'success');
    }
    
    updateCartCount();
}

async function toggleFavorite(productId, productName) {
    console.log('Toggling favorite:', productId);
    
    if (currentUser) {
        try {
            if (userFavorites[productId]) {
                // Remove from favorites
                const { error } = await window.supabase
                    .from('favorites')
                    .delete()
                    .eq('user_id', currentUser.id)
                    .eq('product_id', parseInt(productId));
                
                if (error) throw error;
                
                delete userFavorites[productId];
                showAlert('Removed from favorites', 'success');
            } else {
                // Add to favorites
                const { error } = await window.supabase
                    .from('favorites')
                    .insert({
                        user_id: currentUser.id,
                        product_id: parseInt(productId)
                    });
                
                if (error) throw error;
                
                userFavorites[productId] = productName;
                showAlert('Added to favorites!', 'success');
            }
        } catch (error) {
            console.error('Error toggling favorite:', error);
            showAlert('Error updating favorites', 'error');
        }
    } else {
        if (userFavorites[productId]) {
            delete userFavorites[productId];
            showAlert('Removed from favorites', 'success');
        } else {
            userFavorites[productId] = productName;
            showAlert('Added to favorites!', 'success');
        }
        localStorage.setItem('favorites', JSON.stringify(userFavorites));
    }
    
    updateFavoriteButtons();
    updateFavoritesCount();
}

function updateFavoriteButtons() {
    document.querySelectorAll('.like-btn').forEach(button => {
        const productId = button.dataset.productId;
        const isFavorite = userFavorites[productId];
        
        if (isFavorite) {
            button.classList.add('active');
            button.querySelector('i').classList.remove('far');
            button.querySelector('i').classList.add('fas');
        } else {
            button.classList.remove('active');
            button.querySelector('i').classList.remove('fas');
            button.querySelector('i').classList.add('far');
        }
    });
}

function updateCartCount() {
    let totalItems = 0;
    for (let productId in userCart) {
        totalItems += userCart[productId].quantity;
    }
    
    const cartCountElement = document.getElementById('cart-count');
    if (cartCountElement) {
        cartCountElement.textContent = totalItems;
    }
}

function updateFavoritesCount() {
    const favoritesCount = Object.keys(userFavorites).length;
    const favoritesCountElement = document.getElementById('favorites-count');
    if (favoritesCountElement) {
        favoritesCountElement.textContent = favoritesCount;
    }
}

function setupEventListeners() {
    // Category buttons
    document.querySelectorAll('.category-btn').forEach(button => {
        button.addEventListener('click', function() {
            const category = this.dataset.category;
            displayProducts(category);
            
            // Update active state
            document.querySelectorAll('.category-btn').forEach(btn => btn.classList.remove('active'));
            this.classList.add('active');
        });
    });
}

function showProductDetails(productId) {
    // Redirect to product detail page
    window.location.href = `product1.html?id=${productId}`;
}

function showAlert(message, type = 'success') {
    const alert = document.createElement('div');
    alert.className = `alert alert-${type === 'success' ? 'success' : 'danger'} alert-dismissible fade show`;
    alert.style.position = 'fixed';
    alert.style.top = '20px';
    alert.style.right = '20px';
    alert.style.zIndex = '9999';
    alert.style.minWidth = '300px';
    alert.innerHTML = `
        ${message}
        <button type="button" class="btn-close" onclick="this.parentElement.remove()"></button>
    `;
    
    document.body.appendChild(alert);
    
    setTimeout(() => {
        if (alert.parentElement) {
            alert.remove();
        }
    }, 3000);
}

function getStaticProducts() {
    return [
        { id: 1, name: 'Bow keychain', category: 'keychains', price: 14.90, image_url: 'images/bow.jpg', is_active: true },
        { id: 2, name: 'Butterfly Keychain', category: 'keychains', price: 18.20, image_url: 'images/butterfly.jpg', is_active: true },
        { id: 3, name: 'Bunny Keychain', category: 'keychains', price: 16.30, image_url: 'images/rabbit.jpg', is_active: true },
        { id: 4, name: 'Capybara Desk Buddy', category: 'deskbuddy', price: 15.66, image_url: 'images/capybara2.jpg', is_active: true },
        { id: 5, name: 'Evil eyes keychain', category: 'keychains', price: 14.44, image_url: 'images/evil eyes.jpg', is_active: true },
        { id: 6, name: 'Cinnamorol Keychain', category: 'keychains', price: 12.40, image_url: 'images/japanese.jpg', is_active: true },
        { id: 7, name: 'Frog Desk Buddy', category: 'deskbuddy', price: 15.33, image_url: 'images/frog.jpg', is_active: true },
        { id: 8, name: 'Octo Buddy', category: 'deskbuddy', price: 25.22, image_url: 'images/octopus.jpg', is_active: true },
        { id: 9, name: 'Strawberry Keychain', category: 'keychains', price: 20.55, image_url: 'images/strawberry.jpg', is_active: true },
        { id: 10, name: 'Phone Charm', category: 'phonecharms', price: 10.99, image_url: 'images/phonecharm1.jpg', is_active: true },
        { id: 11, name: 'Phone Charm', category: 'phonecharms', price: 11.99, image_url: 'images/phonecharm2.jpg', is_active: true },
        { id: 12, name: 'Purse', category: 'accessories', price: 24.99, image_url: 'images/purse1.jpg', is_active: true },
        { id: 13, name: 'Earpod Case', category: 'accessories', price: 16.99, image_url: 'images/sandwich earbud.jpg', is_active: true },
        { id: 14, name: 'Earbud Case', category: 'accessories', price: 15.99, image_url: 'images/sandwich earphone case.jpg', is_active: true },
        { id: 15, name: 'Purse', category: 'accessories', price: 23.99, image_url: 'images/purse2.jpg', is_active: true }
    ];
}

// Export functions to window for onclick handlers
window.addToCart = addToCart;
window.toggleFavorite = toggleFavorite;
window.showProductDetails = showProductDetails;
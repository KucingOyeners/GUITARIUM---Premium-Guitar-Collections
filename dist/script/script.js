/* ======================================================
   GUITARIUM - Complete JavaScript
   Fixed:
   - Product Details now shows correct image, category,
     description, and price (not Rp 0)
   - All products can open details popup
   - Hero Product Details shows proper content
   - Checkout validation uses correct HTML IDs
   - Checkout summary updates correctly
   - Checkout popup works with all products
   ====================================================== */

// ========================= STORAGE KEYS =========================
const CART_KEY = 'guitarium_cart';
const WISHLIST_KEY = 'guitarium_wishlist';
const PROMO_KEY = 'guitarium_promo_end';

// ========================= STATE =========================
let cart = JSON.parse(localStorage.getItem(CART_KEY)) || [];
let wishlist = JSON.parse(localStorage.getItem(WISHLIST_KEY)) || [];

// Product Details Popup State
let popupProducts = [];
let currentPopupIndex = 0;

// ========================= HELPERS =========================
function saveCart() {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
}

function saveWishlist() {
    localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlist));
}

function formatRupiah(number) {
    return 'Rp ' + Number(number).toLocaleString('id-ID');
}

function showNotification(message) {
    const notification = document.getElementById('notification');
    const text = document.getElementById('notification-text');

    if (!notification || !text) return;

    text.textContent = message;
    notification.classList.add('show');

    clearTimeout(notification._timeout);
    notification._timeout = setTimeout(() => {
        notification.classList.remove('show');
    }, 3000);
}

// ========================= ELEMENTS =========================
const userBalanceEl = document.getElementById('userBalance');
const cartBtn = document.getElementById('cart-btn');
const wishlistBtn = document.getElementById('wishlist-btn');
const searchBtn = document.getElementById('search-btn');

const cartPanel = document.querySelector('.cart');
const wishlistPanel = document.getElementById('wishlistPanel');
const searchOverlay = document.getElementById('searchOverlay');

const closeCartBtn = document.querySelector('.close-cart');
const closeWishlistBtn = document.querySelector('.close-wishlist');
const closeSearchBtn = document.getElementById('closeSearch');

const clearSearchBtn = document.getElementById('clearSearch');
const searchInput = document.getElementById('searchInput');

const cartItemsContainer = document.querySelector('.cart-items');
const wishlistItemsContainer = document.querySelector('.wishlist-items');

const cartCountEls = document.querySelectorAll('.cart-count');
const wishlistCountEls = document.querySelectorAll('.wishlist-count');

const subtotalEl = document.querySelector('.subtotal');
const checkoutBtn = document.getElementById('checkoutBtn');
const checkoutPopup = document.getElementById('checkoutPopup');
const closeCheckoutBtn = document.querySelector('.close-checkout');
const payNowBtn = document.getElementById('payNow');

const popup = document.getElementById('popup');
const closePopupBtn = document.querySelector('.close-popup');
const heroDetailBtn = document.getElementById('heroDetailBtn');

// Product popup elements
const mainImg = document.getElementById('mainImg');
const productCategoryEl = document.getElementById('productCategory');
const productTitleEl = document.getElementById('productTitle');
const productDescriptionEl = document.getElementById('productDescription');
const productPriceEl = document.getElementById('productPrice');
const popupAddCartBtn = document.getElementById('popupAddCart');

// Current popup product
let currentPopupProduct = null;

// ========================= PANEL CONTROL =========================
function closeAllPanels() {
    if (cartPanel) cartPanel.classList.remove('active');
    if (wishlistPanel) wishlistPanel.classList.remove('active');
    if (searchOverlay) searchOverlay.classList.remove('active');
    if (popup) popup.classList.remove('active');
    if (checkoutPopup) checkoutPopup.classList.remove('active');
    document.body.style.overflow = '';
}

function openPanel(panel) {
    closeAllPanels();
    if (!panel) return;

    panel.classList.add('active');

    const scrollAllowedPanels = ['cart', 'wishlist-panel'];
    const isScrollable = scrollAllowedPanels.some(c =>
        panel.classList.contains(c)
    );

    document.body.style.overflow = isScrollable ? '' : 'hidden';
}

if (cartBtn) cartBtn.addEventListener('click', () => openPanel(cartPanel));
if (wishlistBtn && wishlistPanel) {
    wishlistBtn.addEventListener('click', () => {
        openPanel(wishlistPanel);
    });
}

if (searchBtn) {
    searchBtn.addEventListener('click', () => {
        openPanel(searchOverlay);
        setTimeout(() => searchInput?.focus(), 100);
    });
}

if (closeCartBtn) closeCartBtn.addEventListener('click', closeAllPanels);
if (closeWishlistBtn) closeWishlistBtn.addEventListener('click', closeAllPanels);
if (closeSearchBtn) closeSearchBtn.addEventListener('click', closeAllPanels);
if (closePopupBtn) closePopupBtn.addEventListener('click', closeAllPanels);
if (closeCheckoutBtn) closeCheckoutBtn.addEventListener('click', closeAllPanels);

// Close when clicking background
[searchOverlay, popup, checkoutPopup].forEach(el => {
    if (!el) return;
    el.addEventListener('click', (e) => {
        if (e.target === el) closeAllPanels();
    });
});

// ESC key
window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeAllPanels();
});

// ========================= CART (FIXED CONTROL) =========================
function addToCart(product) {
    const existing = cart.find(item => item.name === product.name);

    if (existing) {
        existing.quantity += 1;
    } else {
        cart.push({
            ...product,
            quantity: 1
        });
    }

    saveCart();
    renderCart();
    updateCheckoutSummary();
    showNotification(`${product.name} added to bag`);
}

function updateCartQuantity(name, change) {
    // Cari item di dalam cart
    const item = cart.find(i => i.name === name);
    if (!item) return;

    // JIKA ADA SISTEM LIMITED STOCK: Kunci kuantitas agar tidak bisa ditambah/kurang
    if (item.limitedStock) {
        showNotification('Limited stock quantity cannot be changed');
        return;
    }

    item.quantity += change;

    if (item.quantity <= 0) {
        cart = cart.filter(i => i.name !== name);
    }

    saveCart();
    renderCart();
    updateCheckoutSummary();
}

function removeFromCart(name) {
    const item = cart.find(i => i.name === name);

    // JIKA ADA SISTEM LIMITED STOCK: Kembalikan status ketersediaan stock ke 1 sebelum dihapus
    if (item && item.limitedStock) {
        if (typeof getLimitedStockData === "function" && typeof saveLimitedStockData === "function") {
            const data = getLimitedStockData();
            data.stock = 1;
            data.soldAt = null;
            saveLimitedStockData(data);
        }
        if (typeof renderLimitedStock === "function") {
            renderLimitedStock();
        }
    }

    cart = cart.filter(i => i.name !== name);
    saveCart();
    renderCart();
    updateCheckoutSummary();
    showNotification('Item removed from cart');
}

// ========================= CART & CONTROLS (FULL FIX 100%) =========================
function renderCart() {
    if (!cartItemsContainer) return;

    const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
    const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

    cartCountEls.forEach(el => {
        el.textContent = totalItems;
    });

    if (subtotalEl) {
        subtotalEl.textContent = formatRupiah(subtotal);
    }

    const totalItemsEl = document.querySelector('.total-items');
    const totalQuantityEl = document.querySelector('.total-quantity');

    if (totalItemsEl) totalItemsEl.textContent = cart.length;
    if (totalQuantityEl) totalQuantityEl.textContent = totalItems;

    if (cart.length === 0) {
        cartItemsContainer.innerHTML = `
            <div class="empty-state">
                <i class="ri-shopping-bag-line" style="font-size:48px"></i>
                <p>Your cart is empty.</p>
            </div>
        `;
        return;
    }

    // FIX UTAMA: Menggunakan encodeURIComponent agar nama produk dengan tanda petik (seperti Kurt Cobain's) tidak merusak string HTML onclick
    cartItemsContainer.innerHTML = cart.map(item => {
        const safeName = encodeURIComponent(item.name);
        return `
            <div class="cart-item">
                <h4>${item.name}</h4>
                <p>${formatRupiah(item.price)} × ${item.quantity}</p>
                <strong>${formatRupiah(item.price * item.quantity)}</strong>

                <div class="cart-item-controls">
                    <button class="qty-btn"
                        onclick="window.updateCartQuantity('${safeName}', -1)">-</button>

                    <span>${item.quantity}</span>

                    <button class="qty-btn"
                        onclick="window.updateCartQuantity('${safeName}', 1)">+</button>

                    <button class="remove-btn"
                        onclick="window.removeFromCart('${safeName}')">
                        Remove
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

window.updateCartQuantity = function(encodedName, change) {
    const name = decodeURIComponent(encodedName);
    const item = cart.find(i => i.name === name);
    if (!item) return;

    if (item.limitedStock) {
        showNotification('Limited stock quantity cannot be changed');
        return;
    }

    item.quantity += change;

    if (item.quantity <= 0) {
        cart = cart.filter(i => i.name !== name);
    }

    saveCart();
    renderCart();
    updateCheckoutSummary();
};

window.removeFromCart = function(encodedName) {
    const name = decodeURIComponent(encodedName);

    const item = cart.find(i => i.name === name);
    if (item && item.limitedStock) {
        const data = getLimitedStockData();
        data.stock = 1;
        data.soldAt = null;
        saveLimitedStockData(data);
        renderLimitedStock();
    }

    cart = cart.filter(i => i.name !== name);
    saveCart();
    renderCart();
    updateCheckoutSummary();
    showNotification('Item removed from cart');
};

// ========================= WISHLIST (FIXED & STABLE) =========================

function toggleWishlist(product) {
    if (!product) return;

    const existing = wishlist.find(item => item.name === product.name);

    if (existing) {
        wishlist = wishlist.filter(item => item.name !== product.name);
        showNotification(`${product.name} removed from wishlist`);
    } else {
        wishlist.push(product);
        showNotification(`${product.name} added to wishlist`);
    }

    saveWishlist();
    renderWishlist();
    syncWishlistButtons();
}

function removeFromWishlist(encodedName) {
    if (!encodedName) return;

    const name = decodeURIComponent(encodedName);
    wishlist = wishlist.filter(item => item.name !== name);

    saveWishlist();
    renderWishlist();
    syncWishlistButtons();
}

function renderWishlist() {
    const count = wishlist.length;

    if (wishlistCountEls) {
        wishlistCountEls.forEach(el => {
            el.textContent = count;
        });
    }

    if (!wishlistItemsContainer) return;

    if (wishlist.length === 0) {
        wishlistItemsContainer.innerHTML = `
            <div class="empty-state">
                <i class="ri-heart-3-line" style="font-size:48px"></i>
                <p>Your wishlist is empty.</p>
            </div>
        `;
        return;
    }

    wishlistItemsContainer.innerHTML = wishlist.map(item => {
        const safeName = encodeURIComponent(item.name || '');

        return `
            <div class="wishlist-item">
                <h4>${item.name}</h4>
                <p>${formatRupiah(item.price)}</p>

                <div class="wishlist-item-actions">
                    <button class="wishlist-add-cart"
                        onclick="window.addToCart(${JSON.stringify(item)})">
                        Add to Bag
                    </button>

                    <button class="wishlist-remove"
                        onclick="window.removeFromWishlist('${safeName}')">
                        Remove
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

function syncWishlistButtons() {
    document.querySelectorAll('.wishlist-toggle').forEach(btn => {
        const name = btn?.dataset?.name;
        if (!name) return;

        const icon = btn.querySelector('i');
        const active = wishlist.some(item => item.name === name);

        btn.classList.toggle('active', active);

        if (icon) {
            icon.className = active
                ? 'ri-heart-3-fill'
                : 'ri-heart-3-line';
        }
    });
}

// global binding (SAFE)
window.addToCart = window.addToCart || addToCart;
window.removeFromWishlist = removeFromWishlist;
window.toggleWishlist = toggleWishlist;

// ========================= PRODUCT DETAILS =========================
function getProductFromDataset(dataset) {
    const price = parseInt(dataset.price);

    return {
        name: dataset.name || 'Product',
        price: isNaN(price) ? 0 : price,
        image: dataset.image || '',
        category: dataset.category || 'product'
    };
}

function categoryLabel(category) {
    const labels = {
        electric: 'Electric Guitar',
        acoustic: 'Acoustic Guitar',
        pick: 'Pick',
        amp: 'Amplifier',
        string: 'Strings',
        capo: 'Capo',
        product: 'Product'
    };

    return labels[category] || 'Product';
}

function openProductDetails(product, description = '') {
    currentPopupProduct = product;

    if (mainImg) {
        mainImg.src = product.image || '';
        mainImg.alt = product.name;
    }

    if (productCategoryEl) {
        productCategoryEl.textContent = categoryLabel(product.category);
    }

    if (productTitleEl) {
        productTitleEl.textContent = product.name;
    }

    if (productDescriptionEl) {
        productDescriptionEl.textContent =
            description || 'Premium quality guitar product.';
    }

    if (productPriceEl) {
        productPriceEl.textContent = formatRupiah(product.price);
    }

    if (popupAddCartBtn) {
        popupAddCartBtn.onclick = () => {
            addToCart(currentPopupProduct);
        };
    }

    openPanel(popup);
}

// ========================= PRODUCT EVENTS =========================
function updatePopupProduct() {
    if (!popupProducts.length) return;

    const product = popupProducts[currentPopupIndex];

    const mainImg = document.getElementById('mainImg');
    const productTitle = document.getElementById('productTitle');
    const productCategory = document.getElementById('productCategory');
    const productDescription = document.getElementById('productDescription');
    const productPrice = document.getElementById('productPrice');
    const popupAddCart = document.getElementById('popupAddCart');

    if (mainImg) mainImg.src = product.image;
    if (productTitle) productTitle.textContent = product.name;

    if (productCategory) {
        productCategory.textContent =
            (product.category || 'Product')
                .replace(/^\w/, c => c.toUpperCase());
    }

    if (productDescription) {
        productDescription.textContent =
            product.description ||
            'Premium quality product from Guitarium.';
    }

    if (productPrice) {
        productPrice.textContent = formatRupiah(product.price);
    }

    if (popupAddCart) {
        popupAddCart.onclick = () => {
            addToCart(product);
        };
    }
}

function openProductPopup(index) {
    currentPopupIndex = index;
    updatePopupProduct();
    openPanel(popup);
}

function nextPopupProduct() {
    if (!popupProducts.length) return;

    currentPopupIndex =
        (currentPopupIndex + 1) % popupProducts.length;

    updatePopupProduct();
}

function prevPopupProduct() {
    if (!popupProducts.length) return;

    currentPopupIndex =
        (currentPopupIndex - 1 + popupProducts.length) %
        popupProducts.length;

    updatePopupProduct();
}

function initProductButtons() {
    const cards = Array.from(document.querySelectorAll('.product-card'));

    popupProducts = cards.map(card => {
        const img = card.querySelector('img')?.src || '';
        const title = card.querySelector('h3')?.textContent || 'Product';
        const desc =
            card.querySelector('.product-desc')?.textContent ||
            'Premium quality product from Guitarium.';
        const category = card.dataset.category || 'product';

        let price = 0;

        if (card.dataset.price) {
            price = Number(card.dataset.price);
        } else {
            const priceEl = card.querySelector('.new-price');
            if (priceEl) {
                const raw = priceEl.textContent.replace(/[^\d]/g, '');
                price = Number(raw) || 0;
            }
        }

        return {
            name: title,
            price: price,
            image: img,
            category: category,
            description: desc
        };
    });

    document.querySelectorAll('.add-cart').forEach(btn => {
        btn.addEventListener('click', () => {
            addToCart(getProductFromDataset(btn.dataset));
        });
    });

    document.querySelectorAll('.wishlist-toggle').forEach(btn => {
        btn.addEventListener('click', () => {
            toggleWishlist(getProductFromDataset(btn.dataset));
        });
    });

    document.querySelectorAll('.details-btn').forEach((btn, index) => {
        btn.addEventListener('click', () => {
            openProductPopup(index);
        });
    });

    document.querySelectorAll('.nav.prev').forEach(btn => {
        btn.addEventListener('click', prevPopupProduct);
    });

    document.querySelectorAll('.nav.next').forEach(btn => {
        btn.addEventListener('click', nextPopupProduct);
    });

    if (heroDetailBtn) {
        heroDetailBtn.addEventListener('click', () => {
            if (popupProducts.length > 0) {
                openProductPopup(0);
            }
        });
    }
}

// ========================= SEARCH =========================
function filterProducts() {
    const query = (searchInput?.value || '').toLowerCase().trim();

    document.querySelectorAll('.product-card').forEach(card => {
        const text = card.textContent.toLowerCase();
        const match = text.includes(query);
        card.style.display = match ? '' : 'none';
    });
}

if (searchInput) {
    searchInput.addEventListener('input', filterProducts);
}

if (clearSearchBtn) {
    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        filterProducts();
        searchInput.focus();
    });
}

// ========================= CATEGORY FILTER =========================
function initCategoryFilter() {
    const buttons = document.querySelectorAll('.category-btn');

    buttons.forEach(button => {
        button.addEventListener('click', () => {
            buttons.forEach(btn => btn.classList.remove('active'));
            button.classList.add('active');

            const category = button.dataset.category;

            document.querySelectorAll('.product-card').forEach(card => {
                const cardCategory = card.dataset.category;

                if (category === 'all' || cardCategory === category) {
                    card.style.display = '';
                } else {
                    card.style.display = 'none';
                }
            });
        });
    });
}

// ================= PROMO + COUNTDOWN SYSTEM =================

// ================= ELEMENT =================
const daysEl = document.getElementById("days");
const hoursEl = document.getElementById("hours");
const minutesEl = document.getElementById("minutes");
const secondsEl = document.getElementById("seconds");

const promoInfo = document.getElementById("promoInfo");

const promoInput = document.getElementById("promoCode");
const applyPromoBtn = document.getElementById("applyPromoBtn");

// ================= SETTINGS =================
const PROMO_CODE = "GUITAR120";
const PROMO_DISCOUNT = 30;
const PROMO_DAYS = 7;

// ================= CREATE STORAGE =================
let promoEnd = localStorage.getItem("promoEnd");

if (!promoEnd) {

    const future = new Date();

    future.setDate(future.getDate() + PROMO_DAYS);

    promoEnd = future.getTime();

    localStorage.setItem("promoEnd", promoEnd);
}

// ================= UPDATE COUNTDOWN =================
let promoMessageLockedUntil = 0;

function updatePromoCountdown() {

    const now = new Date().getTime();

    let distance = promoEnd - now;

    // kalau expired → reset otomatis
    if (distance <= 0) {

        const resetDate = new Date();

        resetDate.setDate(
            resetDate.getDate() + PROMO_DAYS
        );

        promoEnd = resetDate.getTime();

        localStorage.setItem(
            "promoEnd",
            promoEnd
        );

        distance = promoEnd - now;
    }

    // ================= CALC =================
    const days = Math.floor(
        distance / (1000 * 60 * 60 * 24)
    );

    const hours = Math.floor(
        (distance % (1000 * 60 * 60 * 24)) /
        (1000 * 60 * 60)
    );

    const minutes = Math.floor(
        (distance % (1000 * 60 * 60)) /
        (1000 * 60)
    );

    const seconds = Math.floor(
        (distance % (1000 * 60)) / 1000
    );

    // ================= DISPLAY =================
    if (daysEl) daysEl.textContent = String(days).padStart(2, "0");

    if (hoursEl) hoursEl.textContent = String(hours).padStart(2, "0");

    if (minutesEl) minutesEl.textContent = String(minutes).padStart(2, "0");

    if (secondsEl) secondsEl.textContent = String(seconds).padStart(2, "0");

    // ================= PROMO TEXT =================
    if (promoInfo) {

    // jangan overwrite message kalau masih dalam lock
    if (Date.now() < promoMessageLockedUntil) {
        return;
    }

    promoInfo.innerHTML = `
        Use code <strong>${PROMO_CODE}</strong>
        for a <strong>${PROMO_DISCOUNT}%</strong> discount.
    `;
}
}

// ================= START =================
updatePromoCountdown();

setInterval(
    updatePromoCountdown,
    1000
);

// ========================= CHECKOUT =========================
function updateCheckoutSummary() {
    const totalItems = cart.length;
    const totalQuantity = cart.reduce(
        (sum, item) => sum + item.quantity,
        0
    );

    const subtotal = cart.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0
    );

    const discount = appliedCoupon ? appliedCoupon.discount : 0;
    const totalPrice = Math.max(0, subtotal - discount);

    const itemsEl = document.getElementById('checkoutTotalItems');
    const quantityEl = document.getElementById('checkoutTotalQuantity');
    const priceEl = document.getElementById('checkoutTotalPrice');

    if (itemsEl) itemsEl.textContent = totalItems;
    if (quantityEl) quantityEl.textContent = totalQuantity;
    if (priceEl) priceEl.textContent = formatRupiah(totalPrice);
}

if (checkoutBtn) {
    checkoutBtn.addEventListener('click', () => {
        if (cart.length === 0) {
            showNotification('Your cart is empty');
            return;
        }

        updateCheckoutSummary();
        openPanel(checkoutPopup);
    });
}

if (payNowBtn) {
    payNowBtn.addEventListener('click', () => {
        const name = document.getElementById('customerName')?.value.trim();
        const email = document.getElementById('customerEmail')?.value.trim();
        const phone = document.getElementById('customerPhone')?.value.trim();
        const address = document.getElementById('customerAddress')?.value.trim();

        // Validasi form
        if (!name || !email || !phone || !address) {
            showNotification('Please complete your information');
            return;
        }

        // Hitung subtotal
        const subtotal = cart.reduce(
            (sum, item) => sum + item.price * item.quantity,
            0
        );

        // Hitung diskon promo
        const discount = appliedCoupon ? appliedCoupon.discount : 0;

        // Hitung total akhir
        const total = Math.max(0, subtotal - discount);

        // FIX: Mengambil nilai saldo asli menggunakan fungsi getBalance() agar tidak undefined crash
        const currentBalance = getBalance();

        if (currentBalance < total) {
            showNotification('Balance not enough');
            return;
        }

        // Simpan order ke history
        const receiptCode = addOrderToHistory({
            id: Date.now(),
            receiptCode: null,
            date: new Date().toLocaleString('id-ID'),
            customer: name,
            payment: document.getElementById('paymentMethod')?.value || 'Unknown',
            total: total,
            items: JSON.parse(JSON.stringify(cart))
        });

        // FIX: Kurangi saldo menggunakan hitungan global state yang benar
        setBalance(currentBalance - total);

        // Tandai limited stock sebagai sold out (jika dibeli)
        if (typeof finalizeLimitedStockPurchase === "function") {
            finalizeLimitedStockPurchase();
        }

        // Notifikasi sukses
        showNotification(`Payment successful: ${formatRupiah(total)}`);

        // Jika promo dipakai, mulai cooldown 24 jam
        if (appliedCoupon) {
            startCouponCooldown();
            appliedCoupon = null;

            const promoInput = document.getElementById('promoCode');
            const promoInfo = document.getElementById('promoInfo');

            if (promoInput) promoInput.value = '';
            if (promoInfo) promoInfo.textContent = '';
        }

        // Kosongkan cart
        cart = [];
        saveCart();

        // Refresh tampilan
        renderCart();
        updateCheckoutSummary();
        renderOrderHistory();
        if (typeof renderLimitedStock === "function") {
            renderLimitedStock();
        }

        // Tutup panel
        closeAllPanels();
    });
}

// ========================= INIT =========================
function updateBalanceUI() {
    const balance = getBalance();

    if (userBalanceEl) {
        userBalanceEl.textContent = formatRupiah(balance);
    }
}
document.addEventListener('DOMContentLoaded', () => {
    renderCart();
    renderWishlist();
    syncWishlistButtons();
    initProductButtons();
    initCategoryFilter();
    updateCheckoutSummary();
    filterProducts();
    renderLimitedStock();
    updateBalanceUI();
    renderOrderHistory();
});

function getBalance() {
    const raw = userBalanceEl?.textContent || "0";
    return Number(raw.replace(/[^\d]/g, '')) || 0;
}

function setBalance(value) {
    if (userBalanceEl) {
        userBalanceEl.textContent = formatRupiah(value);
    }
}

const heroImages = [
    "https://images3.alphacoders.com/589/thumb-1920-58905.jpg",
    "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT0WEQXX1C1WUH9M-tU9aLuwzbE_7m4Hq1zow&s",
    "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTxVnXIzEfDX-pe0S1YQyoPPSqWpIr1YNOt4g&s",
    "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT661q58dnRb0qc1jsB2RKoKGOSUNPkhq9q4A&s",
    "https://media.istockphoto.com/id/1293741246/photo/guitar.jpg?s=170667a&w=0&k=20&c=D-Rnqx4wLTVR_ipFdf4YaUehbtXCspCV1rFfFCzfg08=",
    "https://i.ytimg.com/vi/rq1hs0nyT78/hq720.jpg?sqp=-oaymwEhCK4FEIIDSFryq4qpAxMIARUAAAAAGAElAADIQj0AgKJD&rs=AOn4CLDjAQD3_kLZsyggbcU0Hwpx0bKlWg"
];

let heroIndex = 0;
const heroImg = document.getElementById("heroSlideshow");

function changeHeroImage() {
    if (!heroImg || !heroWrapper) return;

    // fade ke hitam
    heroWrapper.style.setProperty("--fade", "1");

    heroImg.style.opacity = 0;

    setTimeout(() => {
        heroIndex = (heroIndex + 1) % heroImages.length;
        heroImg.src = heroImages[heroIndex];

        heroImg.style.opacity = 1;
    }, 800);
}

// mulai langsung
setInterval(changeHeroImage, 4000);

const heroWrapper = document.querySelector(".hero-image");
const ORDER_HISTORY_KEY = 'guitarium_order_history';
const STOCK_KEY = 'guitarium_stock';
const PROMO_CODES = {
    'GUITAR120': 30
};
const COUPON_COOLDOWN_KEY = 'guitarium_coupon_cooldown';

let appliedCoupon = null;

function getCouponCooldown() {
    return Number(localStorage.getItem(COUPON_COOLDOWN_KEY) || 0);
}

function isCouponAvailable() {
    return Date.now() >= getCouponCooldown();
}

function startCouponCooldown() {
    // cooldown 7 hari
    const nextUse = Date.now() + (7 * 24 * 60 * 60 * 1000);

    localStorage.setItem(
        COUPON_COOLDOWN_KEY,
        String(nextUse)
    );
}

function applyPromoCode() {
    const input = document.getElementById('promoCode');
    const info = document.getElementById('promoInfo');

    if (!input || !info) return;

    const code = input.value.trim().toUpperCase();

    // ================= EMPTY INPUT =================
    if (code === '') {

    info.textContent = 'Please enter a promo code first.';

    // lock message 2 detik
    promoMessageLockedUntil = Date.now() + 2000;

    showNotification('Enter promo code first');

    return;
}

    // ================= COOLDOWN CHECK =================
    if (!isCouponAvailable()) {

        const remaining =
            getCouponCooldown() - Date.now();

        const days = Math.floor(
            remaining / (1000 * 60 * 60 * 24)
        );

        const hours = Math.floor(
            (remaining % (1000 * 60 * 60 * 24)) /
            (1000 * 60 * 60)
        );

        const minutes = Math.floor(
            (remaining % (1000 * 60 * 60)) /
            (1000 * 60)
        );

        info.innerHTML = `
    Promo already used
`;

promoMessageLockedUntil = Date.now() + 2000;

        showNotification('Promo already used');
        return;
    }

    // ================= INVALID CODE =================
    if (code !== 'GUITAR120') {

        info.textContent = 'Invalid promo code.';
        showNotification('Invalid promo code');

        return;
    }

    // ================= EMPTY CART =================
    if (cart.length === 0) {

        info.textContent = 'Your cart is empty.';
        showNotification('Cart is empty');

        return;
    }

    // ================= APPLY DISCOUNT =================
    const subtotal = cart.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0
    );

    const discount = Math.floor(subtotal * 0.30);

    appliedCoupon = {
        code: 'GUITAR120',
        discount
    };

    info.innerHTML = `
        Promo applied successfully!<br>
        <strong>30% discount activated.</strong>
    `;

    showNotification('30% discount applied');

    updateCheckoutSummary();
}

document.addEventListener('DOMContentLoaded', () => {
    const applyBtn = document.getElementById('applyPromoBtn');
    const input = document.getElementById('promoCode');

    if (applyBtn) {
        applyBtn.addEventListener('click', applyPromoCode);
    }

    if (input) {
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                applyPromoCode();
            }
        });
    }
});

// ================= LIMITED STOCK GUITAR =================
const LIMITED_STOCK_KEY = 'guitarium_limited_stock';
const LIMITED_PRODUCT_NAME = "Kurt Cobain's 1959 Martin D-18E";

function getLimitedStockData() {
    let data = JSON.parse(localStorage.getItem(LIMITED_STOCK_KEY));

    if (!data) {
        data = {
            stock: 1,
            soldAt: null
        };
        localStorage.setItem(LIMITED_STOCK_KEY, JSON.stringify(data));
    }

    // Auto restock setelah 24 jam jika sudah sold out
    if (data.stock === 0 && data.soldAt) {
        const oneDay = 24 * 60 * 60 * 1000;
        const elapsed = Date.now() - data.soldAt;

        if (elapsed >= oneDay) {
            data.stock = 1;
            data.soldAt = null;
            localStorage.setItem(LIMITED_STOCK_KEY, JSON.stringify(data));
        }
    }

    return data;
}

function saveLimitedStockData(data) {
    localStorage.setItem(LIMITED_STOCK_KEY, JSON.stringify(data));
}

function renderLimitedStock() {
    const statusEl = document.getElementById('limitedStockStatus');
    const buyBtn = document.getElementById('buyLimitedStock');

    if (!statusEl || !buyBtn) return;

    const data = getLimitedStockData();

    if (data.stock > 0) {
        statusEl.textContent = 'Stock Available: 1';
        buyBtn.disabled = false;
        buyBtn.innerHTML = `
            <i class="ri-shopping-bag-line"></i>
            Add to Bag
        `;
    } else {
        statusEl.textContent = 'Sold Out (Restocks in 24 hours)';
        buyBtn.disabled = true;
        buyBtn.innerHTML = `
            <i class="ri-time-line"></i>
            Sold Out
        `;
    }
}

function addLimitedStockToCart() {
    const data = getLimitedStockData();

    if (data.stock <= 0) {
        showNotification('This guitar is sold out');
        return;
    }

    // Cegah item limited ditambahkan lebih dari 1 ke cart
    const existing = cart.find(item => item.name === LIMITED_PRODUCT_NAME);
    if (existing) {
        showNotification('This limited guitar is already in your bag');
        return;
    }

    cart.push({
        name: LIMITED_PRODUCT_NAME,
        price: 93000000000,
        image: './assets/KurtCobain1959MartinD-18E.webp',
        category: 'acoustic',
        quantity: 1,
        limitedStock: true
    });

    saveCart();
    renderCart();
    updateCheckoutSummary();
    showNotification('Limited guitar added to bag');
}

// ================= LIMITED STOCK SAFE OVERRIDE =================
window.updateCartQuantity = function(encodedName, change) {
    const name = decodeURIComponent(encodedName);
    const item = cart.find(i => i.name === name);
    if (!item) return;

    if (item.limitedStock) {
        showNotification('Limited stock quantity cannot be changed');
        return;
    }

    item.quantity += change;

    if (item.quantity <= 0) {
        cart = cart.filter(i => i.name !== name);
    }

    saveCart();
    renderCart();
    updateCheckoutSummary();
};

// ================= LIMITED STOCK SAFE REMOVE =================
window.removeFromCart = function(encodedName) {
    const name = decodeURIComponent(encodedName);

    const item = cart.find(i => i.name === name);
    if (!item) return;

    if (item.limitedStock) {
        const data = getLimitedStockData();
        data.stock = 1;
        data.soldAt = null;
        saveLimitedStockData(data);
        renderLimitedStock();
    }

    cart = cart.filter(i => i.name !== name);

    saveCart();
    renderCart();
    updateCheckoutSummary();
    showNotification('Item removed from cart');
};

// Saat checkout sukses, tandai sebagai sold out jika limited guitar dibeli
function finalizeLimitedStockPurchase() {
    const hasLimited = cart.some(item => item.limitedStock);

    if (!hasLimited) return;

    const data = getLimitedStockData();
    data.stock = 0;
    data.soldAt = Date.now();

    saveLimitedStockData(data);
    renderLimitedStock();
}

// Panggil fungsi ini DI DALAM event payNow,
// tepat SEBELUM:
// cart = [];
//
// Tambahkan:
// finalizeLimitedStockPurchase();

document.addEventListener('DOMContentLoaded', () => {
    renderLimitedStock();

    const buyBtn = document.getElementById('buyLimitedStock');
    if (buyBtn) {
        buyBtn.addEventListener('click', addLimitedStockToCart);
    }
});

// ================= BACK TO TOP =================
document.addEventListener('DOMContentLoaded', () => {
    const backToTopBtn = document.getElementById('backToTop');

    if (!backToTopBtn) return;

    function toggleBackToTop() {
        if (window.scrollY > 300) {
            backToTopBtn.classList.add('show');
        } else {
            backToTopBtn.classList.remove('show');
        }
    }

    window.addEventListener('scroll', toggleBackToTop);
    toggleBackToTop();

    backToTopBtn.addEventListener('click', () => {
        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        });
    });
});

// ================= ORDER HISTORY =================
function getOrderHistory() {
    return JSON.parse(localStorage.getItem(ORDER_HISTORY_KEY)) || [];
}

function saveOrderHistory(history) {
    localStorage.setItem(ORDER_HISTORY_KEY, JSON.stringify(history));
}

function generateReceiptCode() {
    const prefix = "GTRM";

    const now = new Date();

    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");

    const datePart = `${year}${month}${day}`;

    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let unique = "";

    for (let i = 0; i < 6; i++) {
        unique += chars[Math.floor(Math.random() * chars.length)];
    }

    return `${prefix}-${datePart}-${unique}`;
}

function addOrderToHistory(order) {
    const history = getOrderHistory();

    const receiptCode = generateReceiptCode();

    const newOrder = {
        ...order,
        receiptCode: receiptCode
    };

    history.unshift(newOrder);
    saveOrderHistory(history);

    return receiptCode;
}

function renderOrderHistory() {
    const container = document.getElementById('orderHistoryList');
    const emptyState = document.getElementById('orderHistoryEmpty');
    if (!container) return;

    const history = getOrderHistory();

    if (history.length === 0) {
        container.innerHTML = '';
        if (emptyState) emptyState.style.display = 'block';
        return;
    }

    if (emptyState) emptyState.style.display = 'none';

    container.innerHTML = history.map(order => `
        <div class="order-history-item">
            <h3>Order #${order.id}</h3>
            <p><strong>Date:</strong> ${order.date}</p>
            <p><strong>Customer:</strong> ${order.customer}</p>
            <p><strong>Payment:</strong> ${order.payment}</p>
            <p><strong>Total:</strong> ${formatRupiah(order.total)}</p>

            <p><strong>Receipt:</strong> ${order.receiptCode || '-'}</p>

            <ul>
                ${order.items.map(item => `
                    <li>${item.name} × ${item.quantity}</li>
                `).join('')}
            </ul>
        </div>
    `).join('');
}

function openOrderHistory() {
    const panel = document.getElementById('orderHistoryPanel');
    if (!panel) return;

    renderOrderHistory();
    panel.classList.add('active');
    document.body.style.overflow = 'hidden';
}

function closeOrderHistory() {
    const panel = document.getElementById('orderHistoryPanel');
    if (!panel) return;

    panel.classList.remove('active');
    document.body.style.overflow = '';
}

document.addEventListener('DOMContentLoaded', () => {
    const openBtn = document.getElementById('openOrderHistory');
    const closeBtn = document.querySelector('.close-order-history');
    const panel = document.getElementById('orderHistoryPanel');

    if (openBtn) {
        openBtn.addEventListener('click', (e) => {
            e.preventDefault();
            openOrderHistory();
        });
    }

    if (closeBtn) {
        closeBtn.addEventListener('click', closeOrderHistory);
    }

    if (panel) {
        panel.addEventListener('click', (e) => {
            if (e.target === panel) {
                closeOrderHistory();
            }
        });
    }
});

// ========================= REFUND PANEL + PROCESS (FIXED SINKRON) =========================
// Letakkan kode ini di PALING BAWAH script.js menggantikan block IIFE lama

(function () {
    "use strict";

    // ========================= HELPER =========================
    function getOrderHistoryData() {
        try {
            return JSON.parse(localStorage.getItem("guitarium_order_history")) || [];
        } catch {
            return [];
        }
    }

    function saveOrderHistoryData(data) {
        localStorage.setItem("guitarium_order_history", JSON.stringify(data));
    }

    function formatCurrency(value) {
        if (typeof formatRupiah === "function") {
            return formatRupiah(value);
        }
        return "Rp " + Number(value || 0).toLocaleString("id-ID");
    }

    function notify(message) {
        if (typeof showNotification === "function") {
            showNotification(message);
        } else {
            alert(message);
        }
    }

    function refundUpdateBalanceUI() {
        const balanceEl = document.getElementById("userBalance");
        if (balanceEl && typeof getBalance === "function") {
            balanceEl.textContent = formatRupiah(getBalance());
        }
    }

    function closeRefundPanel() {
        const refundPanel = document.getElementById("refundPanel");
        if (!refundPanel) return;

        refundPanel.classList.remove("active");
        document.body.style.overflow = '';
    }

    function openRefundPanel() {
        const refundPanel = document.getElementById("refundPanel");
        if (!refundPanel) {
            notify("Refund panel not found.");
            return;
        }

        closeAllPanels(); // Tutup panel lain jika terbuka
        refundPanel.classList.add("active");
        document.body.style.overflow = 'hidden';

        // Auto-fill receipt dengan receipt terakhir dari history
        const history = getOrderHistoryData();
        if (history.length > 0) {
            const lastOrder = history[0]; // Ambil data paling baru (index 0)
            const receiptInput = document.getElementById("refundReceipt");
            if (receiptInput && lastOrder.receiptCode) {
                receiptInput.value = lastOrder.receiptCode;
            }
        }
    }

    // ========================= PROCESS REFUND =========================
    function processRefund() {
        const fullName = document.getElementById("refundFullName")?.value.trim();
        const email = document.getElementById("refundEmail")?.value.trim();
        const phone = document.getElementById("refundPhone")?.value.trim();
        const address = document.getElementById("refundAddress")?.value.trim();
        const receiptId = document.getElementById("refundReceipt")?.value.trim();

        // ---------- VALIDATION ----------
        if (!fullName || !email || !phone || !address || !receiptId) {
            notify("Please complete all refund fields.");
            return;
        }

        if (!email.includes("@") || !email.includes(".")) {
            notify("Please enter a valid email address.");
            return;
        }

        // ---------- LOAD ORDER HISTORY ----------
        let orderHistory = getOrderHistoryData();

        const receiptIndex = orderHistory.findIndex(
            (order) => String(order.receiptCode).trim() === String(receiptId).trim()
        );

        if (receiptIndex === -1) {
            notify("Receipt not found.");
            return;
        }

        const order = orderHistory[receiptIndex];

        // Ambil total asli order
        const originalTotal = Number(order.total || 0);

        if (!originalTotal || isNaN(originalTotal)) {
            notify("Invalid receipt total.");
            return;
        }

        // ---------- REFUND 80% ----------
        const refundAmount = Math.floor(originalTotal * 0.8);

        // ---------- UPDATE BALANCE ----------
        if (typeof getBalance === "function" && typeof setBalance === "function") {
            let currentBalance = getBalance();
            const finalBalance = currentBalance + refundAmount;
            setBalance(finalBalance);
        }

        // ---------- REMOVE ORDER FROM HISTORY ----------
        orderHistory.splice(receiptIndex, 1);
        saveOrderHistoryData(orderHistory);

        if (typeof renderOrderHistory === "function") {
            renderOrderHistory();
        }

        // ---------- RESET FORM ----------
        [
            "refundFullName",
            "refundEmail",
            "refundPhone",
            "refundAddress",
            "refundReceipt"
        ].forEach((id) => {
            const el = document.getElementById(id);
            if (el) el.value = "";
        });

        // ---------- CLOSE PANEL ----------
        closeRefundPanel();

        // ---------- SUCCESS NOTIFICATION ----------
        notify(`Refund successful! ${formatCurrency(refundAmount)} has been returned to your balance.`);
    }

    // Expose globally agar bisa diakses HTML/Inline event
    window.processRefund = processRefund;
    window.openRefundPanel = openRefundPanel;
    window.closeRefundPanel = closeRefundPanel;

    // ========================= INIT REFUND SYSTEM =========================
    function initRefundSystem() {
        const refundPanel = document.getElementById("refundPanel");
        // FIX: Menyesuaikan target ID tombol ke 'refundNowBtn' sesuai dengan HTML
        const refundNowBtn = document.getElementById("refundNowBtn");
        const closeRefundBtn = document.getElementById("closeRefundBtn");

        // ---------- Cari link "Refund" di footer ----------
        const refundLinks = Array.from(
            document.querySelectorAll(".footer-links a, footer a, #openRefundBtn")
        ).filter((a) => a.textContent.toLowerCase().includes("refund") || a.id === "openRefundBtn");

        refundLinks.forEach((link) => {
            link.addEventListener("click", function (e) {
                e.preventDefault();
                openRefundPanel();
            });
        });

        // ---------- Tombol Close X ----------
        if (closeRefundBtn) {
            closeRefundBtn.addEventListener("click", function (e) {
                e.preventDefault();
                closeRefundPanel();
            });
        }

        // ---------- Klik Area Gelap Overlay ----------
        if (refundPanel) {
            refundPanel.addEventListener("click", function (e) {
                if (e.target === refundPanel) {
                    closeRefundPanel();
                }
            });
        }

        // ---------- Tombol Process Refund ----------
        if (refundNowBtn) {
            refundNowBtn.addEventListener("click", function (e) {
                e.preventDefault();
                processRefund();
            });
        }
    }

    // Jalankan setelah DOM siap
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initRefundSystem);
    } else {
        initRefundSystem();
    }
})();

document.addEventListener('DOMContentLoaded', () => {
    const btn = document.getElementById('clearOrderHistory');
    const modal = document.getElementById('clearConfirmModal');
    const yesBtn = document.getElementById('confirmYes');
    const noBtn = document.getElementById('confirmNo');

    if (!btn || !modal) return;

    function openModal() {
        modal.classList.add('active');
    }

    function closeModal() {
        modal.classList.remove('active');
    }

    btn.addEventListener('click', () => {
        openModal();
    });

    noBtn?.addEventListener('click', () => {
        closeModal();
    });

    yesBtn?.addEventListener('click', () => {
        localStorage.setItem('guitarium_order_history', JSON.stringify([]));

        if (typeof renderOrderHistory === 'function') {
            renderOrderHistory();
        }

        if (typeof showNotification === 'function') {
            showNotification('Order history cleared');
        }

        closeModal();
    });

    // klik background untuk close
    modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal();
    });
});
// Global category filter for category pages.
// Read initial value from window (category pages set `window.categoryPageFilter` before this script loads).
let categoryPageFilter = (typeof window !== 'undefined' && window.categoryPageFilter) ? window.categoryPageFilter : null;

// Login/Logout Functionality
function checkLoginStatus() {
	const loggedInUser = localStorage.getItem('shopHubLoggedIn');
	const accountText = document.getElementById('accountText');
	const accountLink = document.getElementById('accountLink');

	if (loggedInUser && accountText) {
		try {
			const user = JSON.parse(loggedInUser) || {};
			const name = user.username || user.name || (user.email ? (user.email.split('@')[0]) : null) || user.phone || 'Account';
			accountText.textContent = `${name} (Logout)`;
			if (accountLink) accountLink.style.cursor = 'pointer';
		} catch (e) {
			console.warn('Invalid shopHubLoggedIn data', e);
		}
	} else if (accountText) {
		accountText.textContent = 'Login';
	}
}

function handleAccountClick() {
	const loggedInUser = localStorage.getItem('shopHubLoggedIn');

	if (loggedInUser) {
		// User is logged in, offer logout
		if (confirm('Click OK to logout from ShopHub')) {
			localStorage.removeItem('shopHubLoggedIn');
			window.location.href = 'login.html';
		}
	} else {
		// User is not logged in, redirect to login
		window.location.href = 'login.html';
	}
}

// Check login status when page loads
window.addEventListener('load', checkLoginStatus);

// Admin Mode: Press 'ssd' to open admin panel
let adminKeyBuffer = '';
document.addEventListener('keypress', function(e) {
	adminKeyBuffer += e.key.toLowerCase();
	if (adminKeyBuffer.length > 10) adminKeyBuffer = adminKeyBuffer.slice(-10);
	if (adminKeyBuffer.endsWith('ssd')) {
		adminKeyBuffer = '';
		openAdminMode();
	}
});

function openAdminMode() {
	sessionStorage.setItem('adminMode', 'true');
	window.location.href = 'admin.html';
}

document.addEventListener('DOMContentLoaded', () => {
	const TAX_RATE = 0.05;
	const cart = { items: [] };
	let allProducts = [];
	let filteredProducts = [];
	let currentProduct = null;

	// Embedded menu data - no CORS issues
	const menuData = {
		"stores": [
			{
				"id": "store_1",
				"name": "Electronics",
				"category": "electronics",
				"items": [
					{ "id": "p1", "name": "Wireless Headphones", "price": 1500, "description": "Premium sound quality, 40-hour battery", "rating": 4.5, "reviews": 1250 },
					{ "id": "p2", "name": "USB-C Cable", "price": 350, "description": "Fast charging cable, 2m length", "rating": 4.2, "reviews": 580 },
					{ "id": "p3", "name": "Phone Stand", "price": 500, "description": "Adjustable aluminum stand", "rating": 4.7, "reviews": 890 },
					{ "id": "p4", "name": "Power Bank", "price": 1200, "description": "20000mAh capacity, dual USB", "rating": 4.4, "reviews": 2100 },
					{ "id": "p7", "name": "Screen Protector", "price": 200, "description": "Tempered glass, anti-glare", "rating": 4.3, "reviews": 1500 },
					{ "id": "p8", "name": "Phone Case", "price": 400, "description": "Anti-shock protection, slim design", "rating": 4.6, "reviews": 3200 },
					{ "id": "p85", "name": "Bluetooth Speaker", "price": 2000, "description": "360° sound, waterproof IPX7", "rating": 4.5, "reviews": 1800 },
					{ "id": "p86", "name": "Smartwatch", "price": 3500, "description": "Fitness tracking, AMOLED display", "rating": 4.6, "reviews": 2500 },
					{ "id": "p87", "name": "Tablet Stand", "price": 600, "description": "Universal fit, aluminum build", "rating": 4.4, "reviews": 750 },
					{ "id": "p200", "name": "Wireless Charger", "price": 999, "description": "Fast charging pad, all phones", "rating": 4.5, "reviews": 1100 },
					{ "id": "p201", "name": "USB Hub", "price": 1299, "description": "7-port USB 3.0 hub", "rating": 4.3, "reviews": 650 },
					{ "id": "p202", "name": "Storage Flash Drive", "price": 599, "description": "128GB USB 3.1 speed", "rating": 4.6, "reviews": 820 }
				]
			},
			{
				"id": "store_2",
				"name": "Men's Fashion",
				"category": "mens_fashion",
				"items": [
					{ "id": "p9", "name": "T-Shirt", "price": 800, "description": "100% cotton, multiple colors", "rating": 4.3, "reviews": 2100 },
					{ "id": "p10", "name": "Jeans", "price": 1500, "description": "Durable denim, slim fit", "rating": 4.5, "reviews": 3500 },
					{ "id": "p11", "name": "Casual Shirt", "price": 1200, "description": "Comfortable fit, wrinkle-free", "rating": 4.2, "reviews": 1800 },
					{ "id": "p12", "name": "Sports Jersey", "price": 900, "description": "Breathable fabric, perfect for gym", "rating": 4.4, "reviews": 1200 },
					{ "id": "p89", "name": "Polo Shirt", "price": 1100, "description": "Classic style, premium cotton", "rating": 4.5, "reviews": 950 },
					{ "id": "p90", "name": "Shorts", "price": 700, "description": "Summer wear, quick-dry", "rating": 4.3, "reviews": 1100 },
					{ "id": "p91", "name": "Formal Trousers", "price": 1800, "description": "Office ready, cotton blend", "rating": 4.6, "reviews": 1400 },
					{ "id": "p92", "name": "Jacket", "price": 3500, "description": "Winter essential, water-resistant", "rating": 4.5, "reviews": 800 },
					{ "id": "p203", "name": "Sweater", "price": 1400, "description": "Cozy knit, warm winters", "rating": 4.4, "reviews": 920 },
					{ "id": "p204", "name": "Hoodie", "price": 1600, "description": "Comfortable streetwear", "rating": 4.5, "reviews": 1350 },
					{ "id": "p205", "name": "Chinos", "price": 1300, "description": "Smart casual pants", "rating": 4.3, "reviews": 780 }
				]
			},
			{
				"id": "store_3",
				"name": "Women's Fashion",
				"category": "womens_fashion",
				"items": [
					{ "id": "p13", "name": "Saree", "price": 2500, "description": "Silk blend, traditional design", "rating": 4.6, "reviews": 1900 },
					{ "id": "p14", "name": "Kurta", "price": 1800, "description": "Traditional design, breathable", "rating": 4.5, "reviews": 2200 },
					{ "id": "p15", "name": "Dress", "price": 2000, "description": "Casual elegant, perfect for events", "rating": 4.7, "reviews": 2800 },
					{ "id": "p16", "name": "Lehenga", "price": 3500, "description": "Festive wear, embroidered", "rating": 4.8, "reviews": 1600 },
					{ "id": "p95", "name": "Salwar Kameez", "price": 2200, "description": "Ethnic wear, comfortable fit", "rating": 4.4, "reviews": 1400 },
					{ "id": "p96", "name": "Gown", "price": 4500, "description": "Evening wear, premium fabric", "rating": 4.8, "reviews": 900 },
					{ "id": "p206", "name": "Top", "price": 699, "description": "Stylish casual top", "rating": 4.4, "reviews": 610 },
					{ "id": "p207", "name": "Skirt", "price": 1150, "description": "Comfortable daily wear", "rating": 4.5, "reviews": 890 },
					{ "id": "p208", "name": "Jeggings", "price": 950, "description": "Trendy and comfy", "rating": 4.6, "reviews": 1200 }
				]
			},
			{
				"id": "store_4",
				"name": "Home & Kitchen",
				"category": "home_kitchen",
				"items": [
					{ "id": "p17", "name": "Kitchen Knife Set", "price": 1200, "description": "5-piece stainless steel set", "rating": 4.5, "reviews": 1200 },
					{ "id": "p18", "name": "Bed Sheets", "price": 800, "description": "100% cotton, king size", "rating": 4.6, "reviews": 2100 },
					{ "id": "p19", "name": "Coffee Maker", "price": 2500, "description": "Brew-fresh filter coffee", "rating": 4.4, "reviews": 950 },
					{ "id": "p20", "name": "LED Bulbs", "price": 450, "description": "12W, cool white, energy-saving", "rating": 4.7, "reviews": 3100 },
					{ "id": "p21", "name": "Pillow Set", "price": 1500, "description": "Memory foam, pack of 2", "rating": 4.8, "reviews": 1800 },
					{ "id": "p22", "name": "Vacuum Cleaner", "price": 5500, "description": "Cordless, powerful suction", "rating": 4.5, "reviews": 1100 },
					{ "id": "p209", "name": "Mixing Bowls", "price": 599, "description": "Set of 4 stainless steel", "rating": 4.4, "reviews": 520 },
					{ "id": "p210", "name": "Dining Table", "price": 8500, "description": "4-seater wooden table", "rating": 4.6, "reviews": 450 },
					{ "id": "p211", "name": "Dinner Set", "price": 2200, "description": "32-piece ceramic set", "rating": 4.5, "reviews": 780 }
				]
			},
			{
				"id": "store_5",
				"name": "Books & Media",
				"category": "books",
				"items": [
					{ "id": "p23", "name": "Fiction Novel", "price": 500, "description": "Best-selling author, 300 pages", "rating": 4.6, "reviews": 2500 },
					{ "id": "p24", "name": "Self-Help Guide", "price": 450, "description": "Personal development, practical tips", "rating": 4.5, "reviews": 1800 },
					{ "id": "p25", "name": "Technical Book", "price": 800, "description": "Programming basics, sample code", "rating": 4.7, "reviews": 950 },
					{ "id": "p26", "name": "Cooking Book", "price": 550, "description": "100 Indian recipes with photos", "rating": 4.8, "reviews": 1200 },
					{ "id": "p212", "name": "Business Strategy", "price": 650, "description": "Complete guide to success", "rating": 4.4, "reviews": 680 },
					{ "id": "p213", "name": "Comic Series", "price": 300, "description": "Adventure and action comics", "rating": 4.5, "reviews": 1100 }
				]
			},
			{
				"id": "store_6",
				"name": "Sports & Fitness",
				"category": "sports",
				"items": [
					{ "id": "p27", "name": "Yoga Mat", "price": 800, "description": "Non-slip TPE material", "rating": 4.6, "reviews": 1300 },
					{ "id": "p28", "name": "Dumbbells Set", "price": 2500, "description": "5kg adjustable weights", "rating": 4.5, "reviews": 1400 },
					{ "id": "p29", "name": "Running Shoes", "price": 3500, "description": "Cushioned sole, lightweight", "rating": 4.7, "reviews": 2100 },
					{ "id": "p30", "name": "Water Bottle", "price": 600, "description": "1 liter capacity, BPA free", "rating": 4.4, "reviews": 980 },
					{ "id": "p214", "name": "Resistance Bands", "price": 450, "description": "Set of 5 different strengths", "rating": 4.5, "reviews": 750 },
					{ "id": "p215", "name": "Skipping Rope", "price": 350, "description": "Adjustable length, bearings", "rating": 4.3, "reviews": 620 },
					{ "id": "p216", "name": "Gym Bag", "price": 1500, "description": "Spacious with compartments", "rating": 4.6, "reviews": 890 },
					{ "id": "p217", "name": "Fitness Tracker", "price": 2999, "description": "Heart rate, steps, sleep tracking", "rating": 4.5, "reviews": 1220 }
				]
			},
			{
				"id": "store_7",
				"name": "Beauty & Personal Care",
				"category": "beauty",
				"items": [
					{ "id": "p31", "name": "Face Wash", "price": 250, "description": "Gentle cleansing formula", "rating": 4.5, "reviews": 1600 },
					{ "id": "p32", "name": "Moisturizer", "price": 450, "description": "Hydrating cream, SPF 30", "rating": 4.6, "reviews": 1400 },
					{ "id": "p33", "name": "Lipstick", "price": 350, "description": "Matte long-lasting formula", "rating": 4.4, "reviews": 980 },
					{ "id": "p34", "name": "Foundation", "price": 600, "description": "Full coverage, all skin tones", "rating": 4.5, "reviews": 1200 },
					{ "id": "p218", "name": "Shampoo", "price": 280, "description": "Sulfate-free, natural ingredients", "rating": 4.5, "reviews": 1450 },
					{ "id": "p219", "name": "Conditioner", "price": 300, "description": "Deep conditioning treatment", "rating": 4.6, "reviews": 1100 },
					{ "id": "p220", "name": "Body Lotion", "price": 350, "description": "Moisturizing, fragrant", "rating": 4.3, "reviews": 890 },
					{ "id": "p221", "name": "Face Mask", "price": 300, "description": "Clay-based, purifying", "rating": 4.4, "reviews": 750 }
				]
			},
			{
				"id": "store_8",
				"name": "Footwear",
				"category": "footwear",
				"items": [
					{ "id": "p35", "name": "Casual Sneakers", "price": 2000, "description": "Canvas material, comfortable", "rating": 4.5, "reviews": 1500 },
					{ "id": "p36", "name": "Formal Shoes", "price": 3500, "description": "Leather, office ready", "rating": 4.6, "reviews": 1200 },
					{ "id": "p37", "name": "Sandals", "price": 600, "description": "Lightweight, anti-slip sole", "rating": 4.3, "reviews": 980 },
					{ "id": "p38", "name": "Boots", "price": 4000, "description": "Winter wear, water-resistant", "rating": 4.6, "reviews": 820 },
					{ "id": "p222", "name": "Flip Flops", "price": 300, "description": "Comfortable, durable", "rating": 4.2, "reviews": 650 },
					{ "id": "p223", "name": "Sports Cleats", "price": 2800, "description": "Football/cricket ready", "rating": 4.5, "reviews": 720 },
					{ "id": "p224", "name": "Loafers", "price": 2200, "description": "Slip-on, professional", "rating": 4.4, "reviews": 540 }
				]
			},
			{
				"id": "store_9",
				"name": "Accessories",
				"category": "accessories",
				"items": [
					{ "id": "p39", "name": "Wrist Watch", "price": 2500, "description": "Analog, leather strap", "rating": 4.5, "reviews": 1300 },
					{ "id": "p40", "name": "Necklace", "price": 1200, "description": "Silver chain, elegant", "rating": 4.4, "reviews": 890 },
					{ "id": "p41", "name": "Bracelet", "price": 800, "description": "Stylish, adjustable", "rating": 4.5, "reviews": 720 },
					{ "id": "p42", "name": "Earrings", "price": 600, "description": "Designer studs", "rating": 4.3, "reviews": 650 },
					{ "id": "p225", "name": "Sunglasses", "price": 1500, "description": "UV protection, trendy", "rating": 4.5, "reviews": 1100 },
					{ "id": "p226", "name": "Scarf", "price": 750, "description": "Cotton blend, colorful", "rating": 4.4, "reviews": 580 },
					{ "id": "p227", "name": "Belt", "price": 650, "description": "Leather, all sizes", "rating": 4.5, "reviews": 490 },
					{ "id": "p228", "name": "Ring", "price": 2200, "description": "Gold-plated, adjustable", "rating": 4.6, "reviews": 420 }
				]
			},
			{
				"id": "store_10",
				"name": "Grocery & Food",
				"category": "grocery",
				"items": [
					{ "id": "p43", "name": "Basmati Rice", "price": 450, "description": "1kg premium quality", "rating": 4.5, "reviews": 1800 },
					{ "id": "p44", "name": "Olive Oil", "price": 650, "description": "Extra virgin, cold-pressed", "rating": 4.6, "reviews": 1200 },
					{ "id": "p45", "name": "Honey Jar", "price": 350, "description": "100% pure, natural", "rating": 4.7, "reviews": 1400 },
					{ "id": "p46", "name": "Dark Chocolate", "price": 200, "description": "Organic, 70% cocoa", "rating": 4.4, "reviews": 900 },
					{ "id": "p229", "name": "Pasta", "price": 180, "description": "500g wheat pasta", "rating": 4.3, "reviews": 650 },
					{ "id": "p230", "name": "Coffee Beans", "price": 550, "description": "Premium blend, 200g", "rating": 4.5, "reviews": 1100 },
					{ "id": "p231", "name": "Tea Leaves", "price": 300, "description": "Assam black tea, 100g", "rating": 4.4, "reviews": 780 },
					{ "id": "p232", "name": "Almond Butter", "price": 399, "description": "Natural, creamy", "rating": 4.6, "reviews": 520 }
				]
			},
			{
				"id": "store_11",
				"name": "Furniture",
				"category": "furniture",
				"items": [
					{ "id": "p47", "name": "Office Chair", "price": 5000, "description": "Ergonomic design, swivel", "rating": 4.5, "reviews": 1100 },
					{ "id": "p48", "name": "Sofa Set", "price": 15000, "description": "3-seater, comfortable", "rating": 4.6, "reviews": 800 },
					{ "id": "p49", "name": "Coffee Table", "price": 4500, "description": "Wooden frame, stylish", "rating": 4.4, "reviews": 650 },
					{ "id": "p50", "name": "Bed Frame", "price": 12000, "description": "Queen size, solid wood", "rating": 4.6, "reviews": 720 },
					{ "id": "p233", "name": "Wall Shelf", "price": 1800, "description": "Floating shelves, pack of 2", "rating": 4.5, "reviews": 580 },
					{ "id": "p234", "name": "Bookshelf", "price": 3500, "description": "5-tier, sturdy", "rating": 4.4, "reviews": 490 },
					{ "id": "p235", "name": "Desk Lamp", "price": 1200, "description": "LED, adjustable", "rating": 4.5, "reviews": 610 }
				]
			},
			{
				"id": "store_12",
				"name": "Mobile & Gadgets",
				"category": "mobile_gadgets",
				"items": [
					{ "id": "p51", "name": "Screen Protector", "price": 180, "description": "Tempered glass, anti-glare", "rating": 4.5, "reviews": 1400 },
					{ "id": "p52", "name": "Phone Case", "price": 350, "description": "Shock-proof, stylish", "rating": 4.6, "reviews": 1600 },
					{ "id": "p53", "name": "Fast Charger", "price": 1200, "description": "Quick charge technology", "rating": 4.5, "reviews": 1100 },
					{ "id": "p54", "name": "Cable Organizer", "price": 300, "description": "Silicone, reusable", "rating": 4.3, "reviews": 520 },
					{ "id": "p236", "name": "Phone Mount", "price": 450, "description": "Car dashboard mount", "rating": 4.4, "reviews": 760 },
					{ "id": "p237", "name": "Data Cable", "price": 400, "description": "1.5m, fast sync", "rating": 4.4, "reviews": 890 },
					{ "id": "p238", "name": "Portable Speaker", "price": 1800, "description": "Waterproof Bluetooth", "rating": 4.5, "reviews": 1200 },
					{ "id": "p239", "name": "Phone Holder Stand", "price": 350, "description": "Universal, adjustable", "rating": 4.5, "reviews": 980 }
				]
			},
			{
				"id": "store_13",
				"name": "Toys & Games",
				"category": "toys",
				"items": [
					{ "id": "p55", "name": "Building Blocks", "price": 1500, "description": "1000 pieces set", "rating": 4.6, "reviews": 1200 },
					{ "id": "p56", "name": "Board Game", "price": 650, "description": "Family fun edition", "rating": 4.4, "reviews": 890 },
					{ "id": "p57", "name": "Action Figure", "price": 450, "description": "Collectible series", "rating": 4.5, "reviews": 720 },
					{ "id": "p58", "name": "Puzzle Game", "price": 400, "description": "1000 pieces, nature scene", "rating": 4.5, "reviews": 650 },
					{ "id": "p240", "name": "Remote Control Car", "price": 2200, "description": "Racing mode, high speed", "rating": 4.6, "reviews": 980 },
					{ "id": "p241", "name": "Rubik's Cube", "price": 250, "description": "Speed cube, smooth", "rating": 4.3, "reviews": 540 }
				]
			},
			{
				"id": "store_14",
				"name": "Pet Supplies",
				"category": "pets",
				"items": [
					{ "id": "p59", "name": "Dog Food", "price": 1200, "description": "Nutritious, 1kg bag", "rating": 4.5, "reviews": 1300 },
					{ "id": "p60", "name": "Pet Toy", "price": 300, "description": "Rubber ball, durable", "rating": 4.4, "reviews": 780 },
					{ "id": "p61", "name": "Cat Litter", "price": 450, "description": "Clumping formula, 5kg", "rating": 4.5, "reviews": 920 },
					{ "id": "p62", "name": "Pet Bed", "price": 2000, "description": "Comfortable mattress", "rating": 4.6, "reviews": 650 },
					{ "id": "p242", "name": "Pet Collar", "price": 350, "description": "Adjustable, comfortable", "rating": 4.3, "reviews": 540 },
					{ "id": "p243", "name": "Leash", "price": 400, "description": "1.5m, strong rope", "rating": 4.4, "reviews": 620 }
				]
			},
			{
				"id": "store_15",
				"name": "Stationery",
				"category": "stationery",
				"items": [
					{ "id": "p63", "name": "Notebook", "price": 150, "description": "100 pages, ruled", "rating": 4.4, "reviews": 1100 },
					{ "id": "p64", "name": "Pen Set", "price": 200, "description": "12 colors, ballpoint", "rating": 4.5, "reviews": 980 },
					{ "id": "p65", "name": "Sketch Pad", "price": 400, "description": "A4 size, 50 sheets", "rating": 4.5, "reviews": 720 },
					{ "id": "p66", "name": "Highlighter", "price": 150, "description": "Pack of 5 colors", "rating": 4.3, "reviews": 650 },
					{ "id": "p244", "name": "Graph Paper", "price": 100, "description": "100 sheets", "rating": 4.2, "reviews": 480 },
					{ "id": "p245", "name": "Marker Set", "price": 500, "description": "24 different colors", "rating": 4.4, "reviews": 710 }
				]
			}
		]
	};

	function formatCurrency(n) {
		return '₹' + Math.round(n);
	}

	function escapeHtml(s) {
		return (s || '').replace(/[&<>"']/g, c => ({
			'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
		})[c]);
	}

	function generateStars(rating) {
		const filled = Math.floor(rating);
		const empty = 5 - filled;
		return '⭐'.repeat(filled) + '☆'.repeat(empty);
	}

	// Load menu data from localStorage (admin changes) or use embedded data
	let activeMenuData = menuData;
	function loadMenuDataFromStorage() {
		try {
			const stored = localStorage.getItem('shoclub_menu');
			if (stored) {
				activeMenuData = JSON.parse(stored);
				console.log('Loaded menu data from localStorage (admin changes)');
				return true;
			}
		} catch (e) {
			console.log('Could not load menu from localStorage: ' + e);
		}
		activeMenuData = menuData;
		return false;
	}

	// Load product images from localStorage (saved in admin mode)
	function loadStoredProductImages() {
		// Support both admin structure (store.products) and embedded structure (store.items)
		activeMenuData.stores.forEach((store, storeIdx) => {
			const items = store.items || store.products || [];
			items.forEach((item, itemIdx) => {
				const imageKey = 'shoclub_product_image_' + storeIdx + '_' + itemIdx;
				try {
					const storedImage = localStorage.getItem(imageKey);
					if (storedImage) {
						item.image = storedImage;
						console.log('Loaded product image from localStorage: ' + imageKey);
					}
				} catch (e) {
					console.log('Could not load image from localStorage: ' + e);
				}
			});
		});
	}

	// Load products from menu data (either localStorage or embedded)
	function loadProducts() {
		console.log('=== loadProducts() called ===');
		console.log('categoryPageFilter value:', categoryPageFilter);
		console.log('typeof categoryPageFilter:', typeof categoryPageFilter);
		
		allProducts = [];
		activeMenuData.stores.forEach((store, storeIdx) => {
			// Support both admin structure (store.products) and embedded structure (store.items)
			const items = store.items || store.products || [];
			const storeName = store.name || store.store || 'Store';
			console.log(`  Store ${storeIdx}: "${storeName}"`);
			
			items.forEach((item, itemIdx) => {
				// Ensure each product has a stable id so Add to Cart can find it
				if (!item.id) {
					item.id = `prod_${storeIdx}_${itemIdx}_${Math.random().toString(36).slice(2,8)}`;
				}
				allProducts.push({
					id: item.id,
					name: item.name,
					price: item.price,
					description: item.description,
					category: store.category,
					categoryName: storeName,
					rating: item.rating || 4,
					reviews: item.reviews || 0,
					image: item.image || null
				});
			});
		});

		console.log('Total allProducts loaded:', allProducts.length);
		console.log('All unique categoryNames in data:', [...new Set(allProducts.map(p => p.categoryName))]);

		// Persist any generated ids back to localStorage so they remain stable
		try {
			localStorage.setItem('shoclub_menu', JSON.stringify(activeMenuData));
			console.log('Saved menu to localStorage');
		} catch (e) {
			// ignore storage errors
		}
		
		// Apply category filter if on category page (categoryPageFilter is set in HTML before scripts.js loads)
		if (typeof categoryPageFilter !== 'undefined' && categoryPageFilter) {
			console.log('=== CATEGORY PAGE MODE ===');
			console.log('categoryPageFilter:', JSON.stringify(categoryPageFilter));
			console.log('  Type:', typeof categoryPageFilter);
			console.log('  Length:', categoryPageFilter.length);
			console.log('  Equals "All"?', categoryPageFilter === 'All');
			
			const beforeCount = allProducts.length;
			
			if (categoryPageFilter === 'All') {
				filteredProducts = [...allProducts];
				console.log('Filter is "All" - showing all products');
			} else {
				// Debug: show what we're matching
				console.log(`Filtering for categoryName === "${categoryPageFilter}"`);
				const testMatches = allProducts.filter(p => {
					const matches = p.categoryName === categoryPageFilter;
					return matches;
				});
				console.log(`  Test: Found ${testMatches.length} matches`);
				
				filteredProducts = allProducts.filter(p => p.categoryName === categoryPageFilter);
			}
			
			console.log(`✓ Filtered from ${beforeCount} total products to ${filteredProducts.length} products`);
			if (filteredProducts.length > 0) {
				console.log('✓ First 3 filtered products:', filteredProducts.slice(0, 3).map(p => `${p.name} (${p.categoryName})`));
			} else {
				console.error('⚠️ WARNING: NO products match categoryName = "' + categoryPageFilter + '"');
				console.error('   Available categoryNames:', [...new Set(allProducts.map(p => p.categoryName))]);
			}
			
			const selectedEl = document.getElementById('selectedCategory');
			if (selectedEl) {
				selectedEl.textContent = categoryPageFilter;
				console.log('Set selectedCategory element to:', categoryPageFilter);
			}
			if (document.getElementById('categoryTitle')) {
				document.getElementById('categoryTitle').textContent = categoryPageFilter;
			}
		} else {
			// Show only 25 recommended products on homepage
			console.log('=== HOMEPAGE MODE (25 recommended) ===');
			filteredProducts = allProducts.slice(0, 25);
			console.log('✓ Showing first 25 of', allProducts.length, 'total products');
			console.log('✓ Categories in these 25:', [...new Set(filteredProducts.map(p => p.categoryName))]);
			if (document.getElementById('selectedCategory')) {
				document.getElementById('selectedCategory').textContent = 'Recommended Products';
			}
		}
		
		renderProducts();
		renderCategoryNav();
	}

	function renderCategoryNav() {
		const navContainer = document.getElementById('categoryNav');
		const dropdownContainer = document.getElementById('categoryDropdown');
		const dropdownBtn = document.getElementById('categoryMenuBtn');
		if (!dropdownContainer) return;

		const categories = ['All', ...new Set(allProducts.map(p => p.categoryName))];
		
		// Populate dropdown menu with all categories
		dropdownContainer.innerHTML = categories.map(cat => 
			`<button class="category-dropdown-item" data-category="${cat}">${cat}</button>`
		).join('');

		dropdownContainer.querySelectorAll('.category-dropdown-item').forEach(item => {
			item.addEventListener('click', selectCategory);
		});

		// Toggle dropdown button
		if (dropdownBtn) {
			dropdownBtn.addEventListener('click', (e) => {
				e.stopPropagation();
				dropdownContainer?.classList.toggle('hidden');
			});
		}

		// Close dropdown when clicking outside
		document.addEventListener('click', (e) => {
			if (dropdownContainer && !dropdownContainer.contains(e.target) && dropdownBtn && !dropdownBtn.contains(e.target)) {
				dropdownContainer.classList.add('hidden');
			}
		});

		function selectCategory(e) {
			const btn = e.target.closest('[data-category]');
			if (!btn) return;

			const category = btn.dataset.category;
			
			// Close dropdown
			if (dropdownContainer) dropdownContainer.classList.add('hidden');
			
			// Map category names to their HTML pages
			const categoryPages = {
				'Electronics': 'electronics.html',
				"Men's Fashion": 'mens-fashion.html',
				"Women's Fashion": 'womens-fashion.html',
				'Home & Kitchen': 'home-kitchen.html',
				'Books & Media': 'books-media.html',
				'Sports & Fitness': 'sports-fitness.html',
				'Beauty & Personal Care': 'beauty-care.html',
				'Footwear': 'footwear.html',
				'Accessories': 'accessories.html',
				'Grocery & Food': 'grocery-food.html',
				'Furniture': 'furniture.html',
				'Mobile & Gadgets': 'mobile-gadgets.html',
				'Toys & Games': 'toys-games.html',
				'Pet Supplies': 'pet-supplies.html',
				'Stationery': 'stationery.html'
			};
			
			// Navigate to category page or category.html as fallback
			const page = categoryPages[category] || 'category.html?category=' + encodeURIComponent(category);
			window.location.href = page;
		}
	}

	function renderProducts() {
		const grid = document.getElementById('productGrid');
		if (!grid) return;

		if (filteredProducts.length === 0) {
			grid.innerHTML = '<div class="no-products">No products found</div>';
			return;
		}

		grid.innerHTML = filteredProducts.map(product => `
			<div class="product-card" data-id="${product.id}">
				<div class="product-image">
					${product.image ? `<img src="${product.image}" alt="${escapeHtml(product.name)}">` : '<div class="image-placeholder">📦</div>'}
				</div>
				<div class="product-info">
					<h3 class="product-name">${escapeHtml(product.name)}</h3>
					<div class="product-rating">
						<span class="stars">${generateStars(product.rating)}</span>
						<span class="reviews">(${product.reviews})</span>
					</div>
					<div class="product-price">${formatCurrency(product.price)}</div>
					<p class="product-desc">${escapeHtml(product.description)}</p>
					<button class="btn-primary add-to-cart-btn" data-id="${product.id}">Add to Cart</button>
				</div>
				</div>
		`).join('');

		// Open detail unless add-to-cart button was clicked
		grid.querySelectorAll('.product-card').forEach(card => {
			card.addEventListener('click', (e) => {
				if (!e.target.closest('.add-to-cart-btn')) {
					openProductDetail(card.dataset.id);
				}
			});
		});

		// Attach click handlers to Add to Cart buttons (and ensure direct helper runs)
		grid.querySelectorAll('.add-to-cart-btn').forEach(btn => {
			btn.addEventListener('click', (e) => {
				e.stopPropagation();
				const product = allProducts.find(p => p.id === btn.dataset.id);
				if (product) addToCart(product);
			});
		});

		// Ensure any other helpers attach to newly rendered buttons
		attachDirectAddBtnListeners();
	}

	// Event delegation for Add to Cart buttons (works reliably after re-renders)
	const productGridEl = document.getElementById('productGrid');
	if (productGridEl) {
		productGridEl.addEventListener('click', (e) => {
			try {
				const btn = e.target.closest('.add-to-cart-btn');
				if (!btn) return;
				e.stopPropagation();
				const id = btn.dataset.id;
				console.debug('Add-to-cart clicked, id=', id);
				if (!id) return;
				const product = allProducts.find(p => p.id === id);
				if (product) {
					console.debug('Found product for addToCart:', product.name);
					addToCart(product);
				} else {
					console.warn('Product not found for id', id);
				}
			} catch (err) {
				console.error('Error in productGrid click handler', err);
			}
		});
	}

	// Extra debug: document-level click logger for add-to-cart (helps when delegation fails)
	document.addEventListener('click', (e) => {
		try {
			if (e.target && e.target.classList && e.target.classList.contains('add-to-cart-btn')) {
				console.debug('DOCUMENT CLICK: add-to-cart-btn clicked, id=', e.target.dataset.id);
			}
		} catch (err) { /* ignore */ }
	});

	// Also attach direct listeners to any existing buttons (in case delegation isn't reached)
	function attachDirectAddBtnListeners() {
		document.querySelectorAll('.add-to-cart-btn').forEach(btn => {
			if (!btn._attachedDirect) {
				btn.addEventListener('click', (ev) => {
					ev.stopPropagation();
					console.debug('Direct click listener fired for', btn.dataset.id);
					const product = allProducts.find(p => p.id === btn.dataset.id);
					if (product) addToCart(product);
				});
				btn._attachedDirect = true;
			}
		});
	}

	// Call once initially and after rendering
	attachDirectAddBtnListeners();

	// Global helper for inline onclick
	window.addToCartById = function(id) {
		try {
			console.debug('addToCartById called for', id);
			const product = allProducts.find(p => p.id === id);
			if (product) addToCart(product);
			else console.warn('addToCartById: product not found', id);
	} catch (err) {
		console.error('Error in addToCartById', err);
	}
	};

	function applyFilters() {
		let filtered = [...filteredProducts];

		const maxPrice = parseInt(document.getElementById('priceFilter')?.value || 5000);
		filtered = filtered.filter(p => p.price <= maxPrice);

		const ratingCheckbox = document.querySelector('.rating-filter:checked');
		if (ratingCheckbox) {
			const minRating = parseInt(ratingCheckbox.value);
			filtered = filtered.filter(p => p.rating >= minRating);
		}

		filteredProducts = filtered;

		const sortBy = document.getElementById('sortBy')?.value || 'relevance';
		switch(sortBy) {
			case 'price-low':
				filteredProducts.sort((a, b) => a.price - b.price);
				break;
			case 'price-high':
				filteredProducts.sort((a, b) => b.price - a.price);
				break;
			case 'rating':
				filteredProducts.sort((a, b) => b.rating - a.rating);
				break;
		}

		renderProducts();
	}

	document.getElementById('priceFilter')?.addEventListener('change', (e) => {
		document.getElementById('priceLabel').textContent = formatCurrency(e.target.value);
		applyFilters();
	});

	document.querySelectorAll('.rating-filter').forEach(checkbox => {
		checkbox.addEventListener('change', applyFilters);
	});

	document.getElementById('sortBy')?.addEventListener('change', applyFilters);

	function openProductDetail(productId) {
		currentProduct = allProducts.find(p => p.id === productId);
		if (!currentProduct) return;

		document.getElementById('detailName').textContent = currentProduct.name;
		document.getElementById('detailRating').textContent = generateStars(currentProduct.rating);
		document.getElementById('detailReviews').textContent = `(${currentProduct.reviews} reviews)`;
		document.getElementById('detailPrice').textContent = formatCurrency(currentProduct.price);
		document.getElementById('detailDescription').textContent = currentProduct.description;

		if (currentProduct.image) {
			document.getElementById('detailImage').src = currentProduct.image;
			document.getElementById('detailImage').classList.remove('hidden');
			document.getElementById('detailImagePlaceholder').classList.add('hidden');
		} else {
			document.getElementById('detailImage').classList.add('hidden');
			document.getElementById('detailImagePlaceholder').classList.remove('hidden');
		}

		document.getElementById('productDetailModal').classList.remove('hidden');
	}

	document.getElementById('productDetailModal')?.addEventListener('click', (e) => {
		if (e.target.id === 'productDetailModal' || e.target.classList.contains('modal-close')) {
			document.getElementById('productDetailModal').classList.add('hidden');
		}
	});

	document.getElementById('addToCartBtn')?.addEventListener('click', () => {
		if (currentProduct) {
			addToCart(currentProduct);
			document.getElementById('productDetailModal').classList.add('hidden');
			showNotification('Added to cart!');
		}
	});

	function addToCart(product) {
		try {
			console.debug('addToCart called for', product && product.id);
			const existing = cart.items.find(i => i.id === product.id);
			if (existing) {
				existing.qty++;
			} else {
				cart.items.push({
					id: product.id,
					name: product.name,
					price: product.price,
					qty: 1
				});
			}
			updateCartUI();
			showNotification('Added to cart!');
		} catch (err) {
			console.error('Error in addToCart:', err, product);
			alert('Unable to add to cart (see console).');
		}
	}

	function removeFromCart(productId) {
		cart.items = cart.items.filter(i => i.id !== productId);
		updateCartUI();
	}

	function changeQty(productId, delta) {
		const item = cart.items.find(i => i.id === productId);
		if (!item) return;
		item.qty = Math.max(0, item.qty + delta);
		if (item.qty === 0) removeFromCart(productId);
		else updateCartUI();
	}

	function calculateTotals() {
		const subtotal = cart.items.reduce((s, i) => s + i.price * i.qty, 0);
		const tax = subtotal * TAX_RATE;
		const total = subtotal + tax;
		return { subtotal, tax, total };
	}

	function updateCartUI() {
		const cartList = document.getElementById('cartList');
		const cartBadge = document.getElementById('cart-badge');
		const cartTotal = document.getElementById('cartTotal');

		const totalCount = cart.items.reduce((s, i) => s + i.qty, 0);
		if (cartBadge) cartBadge.textContent = totalCount;

		if (cartList) {
			if (cart.items.length === 0) {
				cartList.innerHTML = '<div class="empty-cart">Your cart is empty</div>';
			} else {
				cartList.innerHTML = cart.items.map(item => `
					<div class="cart-item">
						<div class="cart-item-info">
							<h4>${escapeHtml(item.name)}</h4>
							<div class="cart-item-price">${formatCurrency(item.price)} × ${item.qty}</div>
						</div>
						<div class="cart-item-actions">
							<button class="qty-btn qty-dec" data-id="${item.id}">−</button>
							<span class="qty">${item.qty}</span>
							<button class="qty-btn qty-inc" data-id="${item.id}">+</button>
							<button class="remove-btn" data-id="${item.id}">🗑️</button>
						</div>
					</div>
				`).join('');

				cartList.querySelectorAll('.qty-dec').forEach(btn => {
					btn.addEventListener('click', () => changeQty(btn.dataset.id, -1));
				});
				cartList.querySelectorAll('.qty-inc').forEach(btn => {
					btn.addEventListener('click', () => changeQty(btn.dataset.id, 1));
				});
				cartList.querySelectorAll('.remove-btn').forEach(btn => {
					btn.addEventListener('click', () => removeFromCart(btn.dataset.id));
				});
			}
		}

		if (cartTotal) {
			const totals = calculateTotals();
			cartTotal.textContent = formatCurrency(totals.total);
		}
	}

	function showNotification(message) {
		const notification = document.createElement('div');
		notification.className = 'notification';
		notification.textContent = message;
		document.body.appendChild(notification);
		setTimeout(() => notification.remove(), 2000);
	}

	// Ensure all header cart icons open the cart sidebar (some pages may have different header markup)
	document.querySelectorAll('#cart-toggle').forEach(el => {
		el.addEventListener('click', (e) => {
			e.stopPropagation();
			document.getElementById('cartSidebar').classList.remove('hidden');
		});
	});

	document.getElementById('cartClose')?.addEventListener('click', () => {
		document.getElementById('cartSidebar').classList.add('hidden');
	});

	document.getElementById('checkoutBtn')?.addEventListener('click', () => {
		if (cart.items.length === 0) {
			alert('Your cart is empty');
			return;
		}
		showPaymentModal();
	});

	function processCheckout(method = 'online', meta = {}) {
		const totals = calculateTotals();
		const now = new Date();
		const paymentId = 'PAY-' + Date.now();
		let userEmail = 'N/A';
		let userPhone = 'N/A';
		let userName = 'N/A';
		const loggedInUser = localStorage.getItem('shopHubLoggedIn');
		if (loggedInUser) {
			try {
				const user = JSON.parse(loggedInUser);
				userEmail = user.email || 'N/A';
				userPhone = user.phone || 'N/A';
				userName = user.username || user.name || userEmail || userPhone || 'N/A';
				if (user.email) {
					fetch('/send_otp', {
						method: 'POST',
						headers: {'Content-Type': 'application/json'},
						body: JSON.stringify({
							email: user.email,
							otp: paymentId
						})
					}).catch(e => console.log('Email notification sent'));
				}
			} catch (e) { console.log('Could not send email'); }
		}

		// Payment object for main app
		const payment = {
			id: paymentId,
			timestamp: now.toLocaleString(),
			items: cart.items.map(i => ({ name: i.name, qty: i.qty, price: i.price })),
			subtotal: totals.subtotal,
			tax: totals.tax,
			total: totals.total,
			status: 'Completed',
			method: method,
			meta: meta
		};

		// Payment object for admin panel
		const adminPayment = {
			id: paymentId,
			user: userEmail !== 'N/A' ? userEmail : userName,
			amount: totals.total,
			date: now.toISOString(),
			status: 'Completed',
			method: method,
			meta: meta
		};

		// Order object for admin panel
		const adminOrder = {
			id: paymentId,
			user: userEmail !== 'N/A' ? userEmail : userName,
			items: cart.items.map(i => ({ name: i.name, qty: i.qty, price: i.price })),
			total: totals.total,
			date: now.toISOString(),
			status: 'Completed'
		};

		// Save to main app keys
		let payments = JSON.parse(localStorage.getItem('payments') || '[]');
		payments.push(payment);
		localStorage.setItem('payments', JSON.stringify(payments));

		let orders = JSON.parse(localStorage.getItem('orders') || '[]');
		orders.push(payment);
		localStorage.setItem('orders', JSON.stringify(orders));

		// Save to admin panel keys
		let shoclub_payments = JSON.parse(localStorage.getItem('shoclub_payments') || '[]');
		shoclub_payments.push(adminPayment);
		localStorage.setItem('shoclub_payments', JSON.stringify(shoclub_payments));

		let shoclub_orders = JSON.parse(localStorage.getItem('shoclub_orders') || '[]');
		shoclub_orders.push(adminOrder);
		localStorage.setItem('shoclub_orders', JSON.stringify(shoclub_orders));

		// Generate invoice
		const container = document.getElementById('printInvoice');
		const itemsHtml = cart.items.map(i => `
			<tr>
				<td>${escapeHtml(i.name)}</td>
				<td style="text-align:right">${i.qty}</td>
				<td style="text-align:right">${formatCurrency(i.price)}</td>
				<td style="text-align:right">${formatCurrency(i.price * i.qty)}</td>
			</tr>
		`).join('');

		container.innerHTML = `
			<div class="invoice luxury-invoice-print" style="padding:36px 32px 32px 32px;font-family:'Segoe UI',Tahoma,Geneva,Verdana,sans-serif;background:#181c2b;color:#f8f6f0;width:100%;max-width:600px;margin:auto;border-radius:18px;border:2.5px solid #d4af37;box-shadow:0 8px 32px 0 rgba(212,175,55,0.13);">
				<h2 style="margin-top:0;color:#d4af37;font-size:2.1em;letter-spacing:0.5px;font-weight:800;text-shadow:0 2px 8px #10152233;">&#129689; ShopHub — Invoice</h2>
				<div style="font-size:1em;color:#bfa76a;margin-bottom:8px;font-weight:500;">Payment ID: <span style='color:#fff;'>${payment.id}</span></div>
				<div style="font-size:1em;color:#bfa76a;margin-bottom:18px;font-weight:500;">Date: <span style='color:#fff;'>${payment.timestamp}</span></div>
				<table style="width:100%;border-collapse:collapse;margin:18px 0 10px 0;background:#101522;border-radius:12px;overflow:hidden;">
					<thead>
						<tr style="border-bottom:2.5px solid #d4af37;background:#181c2b;">
							<th style="text-align:left;padding:12px 8px;color:#d4af37;font-size:1.08em;font-weight:700;">Item</th>
							<th style="text-align:right;padding:12px 8px;color:#d4af37;font-size:1.08em;font-weight:700;">Qty</th>
							<th style="text-align:right;padding:12px 8px;color:#d4af37;font-size:1.08em;font-weight:700;">Price</th>
							<th style="text-align:right;padding:12px 8px;color:#d4af37;font-size:1.08em;font-weight:700;">Total</th>
						</tr>
					</thead>
					<tbody>
						${itemsHtml}
					</tbody>
					<tfoot style="border-top:2.5px solid #d4af37;">
						<tr>
							<td colspan="3" style="text-align:right;padding:10px 8px;color:#bfa76a;font-weight:600;">Subtotal:</td>
							<td style="text-align:right;padding:10px 8px;color:#fff;font-weight:600;">${formatCurrency(totals.subtotal)}</td>
						</tr>
						<tr>
							<td colspan="3" style="text-align:right;padding:10px 8px;color:#bfa76a;font-weight:600;">Tax (5%):</td>
							<td style="text-align:right;padding:10px 8px;color:#fff;font-weight:600;">${formatCurrency(totals.tax)}</td>
						</tr>
						<tr style="border-top:2.5px solid #d4af37;border-bottom:2.5px solid #d4af37;">
							<td colspan="3" style="text-align:right;padding:14px 8px;color:#d4af37;font-weight:800;font-size:1.18em;background:#181c2b;">Grand Total:</td>
							<td style="text-align:right;padding:14px 8px;color:#fff;font-weight:800;font-size:1.18em;background:#181c2b;">${formatCurrency(totals.total)}</td>
						</tr>
					</tfoot>
				</table>
				<div style="margin-top:24px;font-size:1em;color:#d4af37;text-align:center;font-weight:600;">&#10003; Payment Successful</div>
				<div style="margin-top:10px;font-size:0.98em;color:#bfa76a;text-align:center;">Thank you for shopping at <span style='color:#d4af37;font-weight:700;'>ShopHub</span>!</div>
			</div>
		`;

		container.classList.add('hidden');
		
		setTimeout(() => {
			cart.items = [];
			updateCartUI();
			document.getElementById('cartSidebar').classList.add('hidden');
			container.classList.remove('hidden');
			window.print();
			container.classList.add('hidden');
			alert('Order placed successfully! Invoice has been printed.');
		}, 100);
	}

	// Payment modal handlers
	function showPaymentModal() {
		const modal = document.getElementById('paymentModal');
		if (!modal) {
			// fallback: prompt
			const method = prompt('Choose payment method: card / qr / cod', 'card');
			processCheckout(method || 'card');
			return;
		}
		modal.classList.remove('hidden');
		// hide QR container initially
		document.getElementById('qrContainer').style.display = 'none';
	}

	function hidePaymentModal() {
		const modal = document.getElementById('paymentModal');
		modal && modal.classList.add('hidden');
	}

	// Generate a simple QR image URL (uses Google Chart API)
	function generateQrForPayment(paymentObj) {
		try {
			const text = encodeURIComponent(JSON.stringify(paymentObj));
			// size 300x300
			return `https://chart.googleapis.com/chart?cht=qr&chs=300x300&chl=${text}`;
		} catch (e) {
			console.error('Failed to generate QR', e);
			return '';
		}
	}

	// Wire up payment modal buttons
	document.addEventListener('click', (e) => {
		if (e.target && e.target.id === 'paymentModalClose') hidePaymentModal();
		if (e.target && e.target.id === 'cancelPaymentBtn') hidePaymentModal();
		if (e.target && e.target.id === 'confirmPaymentBtn') {
			// read selected method
			const sel = document.querySelector('input[name="paymentMethod"]:checked');
			const method = sel ? sel.value : 'card';
			if (method === 'qr') {
				// generate QR for user to scan then mark payment as QR (simulate confirmation)
				const totals = calculateTotals();
				const tmp = { id: 'QR-' + Date.now(), total: totals.total, timestamp: new Date().toISOString() };
				const qrUrl = generateQrForPayment(tmp);
				const qrImg = document.getElementById('paymentQr');
				const qrText = document.getElementById('qrText');
				document.getElementById('qrContainer').style.display = 'block';
				qrImg.src = qrUrl;
				qrText.textContent = `Payment ID: ${tmp.id} — Amount: ${formatCurrency(tmp.total)}`;
				// After showing QR allow user to click Confirm again to finalize (we'll attach a second click behavior)
				// Change button text to 'I have paid' to simulate confirmation
				const btn = document.getElementById('confirmPaymentBtn');
				btn.textContent = 'I have paid';
				btn.onclick = () => {
					// finalize
					processCheckout('qr', { qrId: tmp.id, qrUrl: qrUrl });
					btn.textContent = 'Confirm Payment';
					btn.onclick = null; // restore normal behavior
					hidePaymentModal();
				};
			} else {
				hidePaymentModal();
				processCheckout(method === 'cod' ? 'cod' : 'online');
			}
		}
	});

	document.getElementById('search')?.addEventListener('input', (e) => {
		const query = (e.target.value || '').toLowerCase().trim();
		
		// Start with the appropriate base set of products
		let baseProducts = allProducts;
		if (typeof categoryPageFilter !== 'undefined' && categoryPageFilter) {
			// On a category page: only search within that category
			baseProducts = allProducts.filter(p => p.categoryName === categoryPageFilter);
		} else {
			// On homepage: only search within recommended 25 products
			baseProducts = allProducts.slice(0, 25);
		}
		
		// Filter by search query
		if (!query) {
			filteredProducts = [...baseProducts];
		} else {
			filteredProducts = baseProducts.filter(p => 
				(p.name || '').toLowerCase().includes(query) ||
				(p.description || '').toLowerCase().includes(query)
			);
		}
		renderProducts();
	});

	// Initialize
	loadMenuDataFromStorage();
	loadStoredProductImages();
	
	// Load products (works on both homepage and category pages)
	loadProducts();
	
	updateCartUI();
});

// AI Help Functions
function aiHelp(type) {
	const responseBox = document.getElementById('aiResponseBox');
	const responseText = document.getElementById('aiResponse');
	const messageInput = document.getElementById('aiMessageInput');
	let message = '';

	switch(type) {
		case 'recommendations':
			message = '💡 <strong>Top Recommendations for You:</strong><br><br>' +
				'📱 Electronics: Smartwatch (4.6★)<br>' +
				'👕 Fashion: Casual Shirt (4.5★)<br>' +
				'🏠 Home: Pillow Set (4.8★)<br>' +
				'📚 Books: Fiction Novel (4.6★)<br><br>' +
				'<em>Use search or categories to explore more!</em>';
			break;
		
		case 'bestsellers':
			message = '⭐ <strong>Best Selling Products:</strong><br><br>' +
				'🥇 #1: Pillow Set - 4.8 rating<br>' +
				'🥈 #2: Lehenga - 4.8 rating<br>' +
				'🥉 #3: Gown - 4.8 rating<br>' +
				'🏅 #4: Cooking Book - 4.8 rating<br><br>' +
				'<em>These are customer favorites!</em>';
			break;
		
		case 'faq':
			message = '❓ <strong>Frequently Asked Questions:</strong><br><br>' +
				'<strong>Q: What\'s the shipping time?</strong><br>' +
				'A: Free delivery above ₹500<br><br>' +
				'<strong>Q: Can I return items?</strong><br>' +
				'A: Yes, 7-day returns policy<br><br>' +
				'<strong>Q: How to track my order?</strong><br>' +
				'A: Check admin panel for order history<br><br>' +
				'<em>More help? Chat with us!</em>';
			break;
		
		case 'chat':
			messageInput.style.display = 'flex';
			document.getElementById('aiUserMessage').focus();
			return;
	}

	responseText.innerHTML = message;
	responseBox.classList.remove('hidden');
	messageInput.style.display = 'none';
	responseBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function sendAiMessage() {
	const userInput = document.getElementById('aiUserMessage').value.trim();
	if (!userInput) return;

	const responseBox = document.getElementById('aiResponseBox');
	const responseText = document.getElementById('aiResponse');
	const messageInput = document.getElementById('aiMessageInput');

	const message = '💬 <strong>Your Question:</strong><br>' + escapeHtml(userInput) + '<br><br>' +
		'<strong>AI Response:</strong><br>' +
		'Thank you for your question! Our customer support team will help you shortly. ' +
		'For immediate assistance, please contact us via email or check our FAQ section.';
	
	responseText.innerHTML = message;
	responseBox.classList.remove('hidden');
	messageInput.style.display = 'none';
	document.getElementById('aiUserMessage').value = '';
	responseBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function closeAiResponse() {
	document.getElementById('aiResponseBox').classList.add('hidden');
	document.getElementById('aiMessageInput').style.display = 'none';
}

// Add escapeHtml function if not already defined
function escapeHtml(text) {
	if (typeof escapeHtml !== 'undefined') return text;
	const map = {
		'&': '&amp;',
		'<': '&lt;',
		'>': '&gt;',
		'"': '&quot;',
		"'": '&#39;'
	};
	return text.replace(/[&<>"']/g, m => map[m]);
}


/**
 * Shopping Cart Module
 * E-commerce cart with discount logic, tax calculation, and inventory checks.
 * 
 * This is a DEMO file for Code Companion presentation.
 * Drop your own scripts into /scripts to analyze them instead.
 */

const TAX_RATES = {
  US: 0.08,
  EU: 0.21,
  UK: 0.20,
  UA: 0.20,
};

const DISCOUNT_RULES = [
  { minAmount: 500, percent: 15, code: "BIG_SPENDER" },
  { minAmount: 200, percent: 10, code: "SAVE10" },
  { minAmount: 100, percent: 5, code: "WELCOME5" },
];

class CartItem {
  constructor(productId, name, price, quantity = 1) {
    this.productId = productId;
    this.name = name;
    this.price = price;
    this.quantity = quantity;
    this.addedAt = new Date();
  }

  get subtotal() {
    return this.price * this.quantity;
  }
}

class ShoppingCart {
  constructor(userId, region = "US") {
    this.userId = userId;
    this.region = region;
    this.items = new Map();
    this.appliedDiscount = null;
    this.createdAt = new Date();
  }

  /**
   * Add item to cart. If item exists, increment quantity.
   * @param {string} productId 
   * @param {string} name 
   * @param {number} price 
   * @param {number} quantity 
   * @returns {CartItem}
   */
  addItem(productId, name, price, quantity = 1) {
    if (price < 0) throw new Error("Price cannot be negative");
    if (quantity < 1) throw new Error("Quantity must be at least 1");

    if (this.items.has(productId)) {
      const existing = this.items.get(productId);
      existing.quantity += quantity;
      return existing;
    }

    const item = new CartItem(productId, name, price, quantity);
    this.items.set(productId, item);
    return item;
  }

  /**
   * Remove item from cart entirely.
   */
  removeItem(productId) {
    if (!this.items.has(productId)) {
      throw new Error(`Product ${productId} not found in cart`);
    }
    this.items.delete(productId);
    this._recalculateDiscount();
  }

  /**
   * Update item quantity. Removes item if quantity is 0.
   */
  updateQuantity(productId, quantity) {
    if (quantity === 0) return this.removeItem(productId);
    if (quantity < 0) throw new Error("Quantity cannot be negative");

    const item = this.items.get(productId);
    if (!item) throw new Error(`Product ${productId} not found in cart`);
    
    item.quantity = quantity;
    this._recalculateDiscount();
  }

  /**
   * Apply a discount code manually.
   * Returns true if applied, false if code is invalid or cart doesn't qualify.
   */
  applyDiscount(code) {
    const rule = DISCOUNT_RULES.find((r) => r.code === code);
    if (!rule) return false;

    const subtotal = this.getSubtotal();
    if (subtotal < rule.minAmount) return false;

    this.appliedDiscount = rule;
    return true;
  }

  /**
   * Auto-apply best available discount based on cart total.
   */
  _recalculateDiscount() {
    const subtotal = this.getSubtotal();
    // BUG: This doesn't clear discount when cart total drops below threshold
    const best = DISCOUNT_RULES.find((r) => subtotal >= r.minAmount);
    if (best) this.appliedDiscount = best;
  }

  getSubtotal() {
    let total = 0;
    for (const item of this.items.values()) {
      total += item.subtotal;
    }
    return total;
  }

  getDiscount() {
    if (!this.appliedDiscount) return 0;
    return this.getSubtotal() * (this.appliedDiscount.percent / 100);
  }

  getTax() {
    const taxable = this.getSubtotal() - this.getDiscount();
    const rate = TAX_RATES[this.region] || 0;
    return taxable * rate;
  }

  /**
   * Final total: subtotal - discount + tax
   */
  getTotal() {
    return this.getSubtotal() - this.getDiscount() + this.getTax();
  }

  /**
   * Validate cart against inventory before checkout.
   * @param {Map<string, number>} inventory - Map of productId -> available stock
   */
  validateInventory(inventory) {
    const issues = [];
    for (const [productId, item] of this.items) {
      const stock = inventory.get(productId) ?? 0;
      if (stock < item.quantity) {
        issues.push({
          productId,
          name: item.name,
          requested: item.quantity,
          available: stock,
        });
      }
    }
    return { valid: issues.length === 0, issues };
  }

  /**
   * Generate order summary for checkout.
   */
  toSummary() {
    const items = Array.from(this.items.values()).map((item) => ({
      product: item.name,
      qty: item.quantity,
      unitPrice: item.price,
      subtotal: item.subtotal,
    }));

    return {
      userId: this.userId,
      region: this.region,
      items,
      subtotal: this.getSubtotal(),
      discount: this.appliedDiscount
        ? { code: this.appliedDiscount.code, amount: this.getDiscount() }
        : null,
      tax: this.getTax(),
      total: this.getTotal(),
      itemCount: this.items.size,
    };
  }

  /**
   * Merge another cart into this one (e.g., anonymous -> logged-in user).
   */
  mergeFrom(otherCart) {
    for (const [productId, item] of otherCart.items) {
      if (this.items.has(productId)) {
        this.items.get(productId).quantity += item.quantity;
      } else {
        this.items.set(productId, item);
      }
    }
    this._recalculateDiscount();
  }
}

/**
 * Checkout processor - handles payment flow.
 */
async function processCheckout(cart, paymentMethod) {
  const summary = cart.toSummary();

  if (summary.items.length === 0) {
    throw new Error("Cannot checkout with an empty cart");
  }

  if (summary.total <= 0) {
    throw new Error("Invalid total amount");
  }

  // Simulate payment processing
  const paymentResult = await simulatePayment(summary.total, paymentMethod);

  if (!paymentResult.success) {
    throw new Error(`Payment failed: ${paymentResult.error}`);
  }

  return {
    orderId: generateOrderId(),
    ...summary,
    payment: paymentResult,
    status: "confirmed",
    confirmedAt: new Date().toISOString(),
  };
}

function simulatePayment(amount, method) {
  return new Promise((resolve) => {
    setTimeout(() => {
      // Simulate 5% failure rate
      const success = Math.random() > 0.05;
      resolve(
        success
          ? { success: true, transactionId: `TXN_${Date.now()}` }
          : { success: false, error: "Card declined" }
      );
    }, 500);
  });
}

function generateOrderId() {
  return `ORD_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export { ShoppingCart, CartItem, processCheckout, TAX_RATES, DISCOUNT_RULES };

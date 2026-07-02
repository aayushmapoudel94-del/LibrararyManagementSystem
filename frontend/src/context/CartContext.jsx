import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { defaultPurchaseFormat, resolveSaleNprClient } from '../utils/purchasePrice.js';

const CART_STORAGE_KEY = 'booknest_cart';

const loadCart = () => {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(arr)) return [];
    return arr.map((i) => ({
      ...i,
      purchaseFormat: i.purchaseFormat || defaultPurchaseFormat({ bookType: i._bookType || 'physical' }),
      lineId: i.lineId || `${i.bookId}:${i.purchaseFormat || 'physical'}`
    }));
  } catch {
    return [];
  }
};

const saveCart = (items) => {
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  } catch (e) {
    console.warn('Could not save cart', e);
  }
};

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const [cart, setCart] = useState(loadCart);

  useEffect(() => {
    saveCart(cart);
  }, [cart]);

  const addToCart = useCallback((book, purchaseFormat) => {
    if (!book?._id || !book.title) return;
    const t = book.bookType || 'physical';
    let fmt = purchaseFormat;
    if (t === 'physical') fmt = 'physical';
    else if (t === 'ebook') fmt = 'ebook';
    else if (t === 'both') {
      if (fmt !== 'physical' && fmt !== 'ebook') return;
    } else {
      fmt = defaultPurchaseFormat(book);
    }
    const price = resolveSaleNprClient(book, fmt);
    const lineId = `${book._id}:${fmt}`;
    setCart((prev) => {
      if (prev.some((i) => i.lineId === lineId)) return prev;
      return [
        ...prev,
        {
          lineId,
          bookId: book._id,
          title: book.title,
          author: book.author || '',
          price,
          purchaseFormat: fmt,
          coverUrl: book.coverImage?.url || ''
        }
      ];
    });
  }, []);

  const removeFromCart = useCallback((lineIdOrBookId) => {
    setCart((prev) => {
      if (prev.some((i) => i.lineId === lineIdOrBookId)) {
        return prev.filter((i) => i.lineId !== lineIdOrBookId);
      }
      return prev.filter((i) => i.bookId !== lineIdOrBookId);
    });
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const cartCount = cart.length;
  const cartTotal = cart.reduce((sum, i) => sum + (i.price || 0), 0);

  const value = {
    cart,
    cartCount,
    cartTotal,
    addToCart,
    removeFromCart,
    clearCart
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

const emptyCart = {
  cart: [],
  cartCount: 0,
  cartTotal: 0,
  addToCart: () => {},
  removeFromCart: () => {},
  clearCart: () => {}
};

export function useCart() {
  const ctx = useContext(CartContext);
  return ctx || emptyCart;
}

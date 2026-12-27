/**
 * src/context/CartContext.jsx — Manajemen Keranjang Belanja dengan useReducer
 * Mendukung aksi: ADD_ITEM, INC_QTY, DEC_QTY, REMOVE_ITEM, dan CLEAR_CART.
 */

import { createContext, useContext, useReducer } from "react";

const CartContext = createContext(null);

function cartReducer(state, action) {
  switch (action.type) {
    case "ADD_ITEM": {
      const exists = state.find((item) => item.id === action.payload.id);
      if (exists) {
        return state.map((item) =>
          item.id === action.payload.id ? { ...item, qty: item.qty + 1 } : item
        );
      }
      return [...state, { ...action.payload, qty: 1 }];
    }
    case "INC_QTY":
      return state.map((i) => (i.id === action.id ? { ...i, qty: i.qty + 1 } : i));
    case "DEC_QTY":
      return state
        .map((i) => (i.id === action.id ? { ...i, qty: i.qty - 1 } : i))
        .filter((i) => i.qty > 0);
    case "REMOVE_ITEM":
      return state.filter((i) => i.id !== action.id);
    case "CLEAR_CART":
      return [];
    default:
      return state;
  }
}

export function CartProvider({ children }) {
  // Contoh 1 item awal agar halaman Keranjang langsung informatif saat diuji
  const [cart, dispatch] = useReducer(cartReducer, [
    { id: 1, name: "Kopi Susu Gula Aren", price: 20000, category: "Kopi Susu", qty: 2 },
  ]);

  const totalItems = cart.reduce((sum, i) => sum + i.qty, 0);
  const subtotal = cart.reduce((sum, i) => sum + i.price * i.qty, 0);

  return (
    <CartContext.Provider value={{ cart, dispatch, totalItems, subtotal }}>
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);

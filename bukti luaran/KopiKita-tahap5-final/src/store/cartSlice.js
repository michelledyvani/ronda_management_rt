/**
 * src/store/cartSlice.js — Redux Toolkit Slice untuk Keranjang Belanja KopiKita
 * Aksi utama: addItem (tambah), decreaseItem (kurangi qty), removeItem (hapus), clearCart (kosongkan).
 */

import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  items: [], // [{ id, name, price, category, qty }]
};

const cartSlice = createSlice({
  name: "cart",
  initialState,
  reducers: {
    // Tambah produk ke keranjang (jika sudah ada, tambah qty +1)
    addItem(state, action) {
      const product = action.payload;
      const existing = state.items.find((item) => item.id === product.id);
      if (existing) {
        existing.qty += 1;
      } else {
        state.items.push({
          id: product.id,
          name: product.name,
          price: Number(product.price),
          category: product.category || "Kopi",
          qty: 1,
        });
      }
    },

    // Kurangi jumlah item 1 (otomatis hapus jika qty mencapai 0)
    decreaseItem(state, action) {
      const id = action.payload;
      const existing = state.items.find((item) => item.id === id);
      if (!existing) return;
      if (existing.qty > 1) {
        existing.qty -= 1;
      } else {
        state.items = state.items.filter((item) => item.id !== id);
      }
    },

    // Hapus satu produk sepenuhnya dari keranjang
    removeItem(state, action) {
      const id = action.payload;
      state.items = state.items.filter((item) => item.id !== id);
    },

    // Kosongkan seluruh isi keranjang
    clearCart(state) {
      state.items = [];
    },
  },
});

export const { addItem, decreaseItem, removeItem, clearCart } = cartSlice.actions;

// Selector terhitung untuk total item & total harga
export const selectCartItems = (state) => state.cart.items;
export const selectCartTotalItems = (state) =>
  state.cart.items.reduce((sum, item) => sum + item.qty, 0);
export const selectCartSubtotal = (state) =>
  state.cart.items.reduce((sum, item) => sum + item.price * item.qty, 0);

export default cartSlice.reducer;

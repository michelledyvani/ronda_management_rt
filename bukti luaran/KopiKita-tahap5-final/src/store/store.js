/**
 * src/store/store.js — Konfigurasi Redux Toolkit Store + Redux DevTools
 */

import { configureStore } from "@reduxjs/toolkit";
import authReducer, { logout } from "./authSlice";
import cartReducer from "./cartSlice";
import { registerUnauthorizedHandler } from "../services/api";

export const store = configureStore({
  reducer: {
    auth: authReducer,
    cart: cartReducer,
  },
  // Redux DevTools aktif otomatis di mode development (ekstensi browser Chrome/Edge)
  devTools: import.meta.env.DEV,
});

// Hubungkan interceptor HTTP 401 pada Axios agar langsung me-reset authSlice
registerUnauthorizedHandler(() => {
  store.dispatch(logout());
});

export default store;

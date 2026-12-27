/**
 * src/store/authSlice.js — Redux Toolkit Slice untuk Autentikasi JWT KopiKita
 */

import { createSlice } from "@reduxjs/toolkit";
import { TOKEN_KEY, USER_KEY } from "../services/api";

function loadInitialUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

const initialState = {
  token: typeof window !== "undefined" ? localStorage.getItem(TOKEN_KEY) : null,
  user: typeof window !== "undefined" ? loadInitialUser() : null,
  error: null,
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    loginSuccess(state, action) {
      const { token, user } = action.payload;
      state.token = token;
      state.user = user;
      state.error = null;
      localStorage.setItem(TOKEN_KEY, token);
      localStorage.setItem(USER_KEY, JSON.stringify(user));
    },
    logout(state) {
      state.token = null;
      state.user = null;
      state.error = null;
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    },
    setAuthError(state, action) {
      state.error = action.payload;
    },
  },
});

export const { loginSuccess, logout, setAuthError } = authSlice.actions;
export const selectIsAuthenticated = (state) => Boolean(state.auth.token);
export const selectAuthUser = (state) => state.auth.user;

export default authSlice.reducer;

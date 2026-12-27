/**
 * tests/ProductCard.rtl.test.jsx — Contoh Unit Test Komponen dengan React Testing Library
 * Jalankan: npx vitest run tests/ProductCard.rtl.test.jsx
 */

import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ProductCard from "../../kopikita-react-tahap4/src/components/ProductCard.jsx";

describe("Komponen <ProductCard /> — KopiKita", () => {
  it("menampilkan badge Favorit dan memanggil onAdd saat tombol + Keranjang diklik", () => {
    const onAdd = vi.fn();
    const menu = {
      id: 1,
      name: "Kopi Susu Gula Aren",
      category: "Kopi Susu",
      price: 20000,
      flavor: "Creamy",
      description: "Espresso arabika dengan gula aren.",
      stock: 15,
      isFavorite: true,
    };

    render(
      <MemoryRouter>
        <ProductCard product={menu} onAdd={onAdd} />
      </MemoryRouter>
    );

    expect(screen.getByText("★ Favorit")).toBeInTheDocument();
    expect(screen.getByText("Stok 15")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "+ Keranjang" }));
    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(onAdd).toHaveBeenCalledWith(menu);
  });

  it("menampilkan badge Habis dan menonaktifkan tombol bila stock === 0", () => {
    const menuHabis = {
      id: 4,
      name: "Cappuccino Espresso",
      category: "Kopi Hitam",
      price: 22000,
      flavor: "Foam Tebal",
      description: "Kopi dengan foam tebal.",
      stock: 0,
      isFavorite: false,
    };

    render(
      <MemoryRouter>
        <ProductCard product={menuHabis} onAdd={() => {}} />
      </MemoryRouter>
    );

    expect(screen.getAllByText("Habis").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Habis" })).toBeDisabled();
  });
});

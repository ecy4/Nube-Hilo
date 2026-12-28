import { LogOut, Package, Search, ShieldCheck, ShoppingBag, User } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

export default function Navbar() {
  const { isAuthenticated, isAdmin, profile, user, signOut } = useAuth();
  const { totalItems, openDrawer } = useCart();

  const navLinkClass = ({ isActive }) =>
    `text-sm transition-colors ${
      isActive ? 'text-[#2D2D2D] font-medium' : 'text-[#2D2D2D]/65 hover:text-[#2D2D2D]'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-[#E5E5E0] bg-[#FAF9F6]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5 group">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#2D2D2D] text-xs font-semibold tracking-wider text-[#FAF9F6] transition-transform group-hover:scale-105">
            N&amp;H
          </span>
          <span className="text-lg font-semibold tracking-tight text-[#2D2D2D]">
            Nube &amp; Hilo
          </span>
        </Link>

        <nav className="hidden items-center gap-8 md:flex">
          <NavLink to="/" className={navLinkClass}>
            Colección
          </NavLink>
          {isAuthenticated && (
            <NavLink to="/mis-pedidos" className={navLinkClass}>
              Mis Pedidos
            </NavLink>
          )}
          {isAdmin && (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                `inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  isActive
                    ? 'border-[#2D2D2D] bg-[#2D2D2D] text-[#FAF9F6]'
                    : 'border-[#E5E5E0] bg-white text-[#2D2D2D] hover:border-[#2D2D2D]'
                }`
              }
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Panel Admin
            </NavLink>
          )}
        </nav>

        <div className="flex items-center gap-2.5">
          <Link
            to="/search"
            title="Buscar prendas"
            aria-label="Buscar prendas"
            className="rounded-full p-2 text-[#2D2D2D]/70 transition-colors hover:bg-[#E5E5E0]/50 hover:text-[#2D2D2D]"
          >
            <Search className="h-4 w-4" />
          </Link>

          {isAuthenticated ? (
            <div className="flex items-center gap-2">
              <Link
                to="/mis-pedidos"
                className="hidden items-center gap-1.5 rounded-full border border-[#E5E5E0] bg-white px-3 py-1.5 text-xs font-medium text-[#2D2D2D] transition-colors hover:border-[#D4C5B9] sm:inline-flex"
              >
                <Package className="h-3.5 w-3.5 text-[#9CAF88]" />
                <span className="max-w-[120px] truncate">
                  {profile?.full_name || user?.email?.split('@')[0]}
                </span>
              </Link>
              <button
                type="button"
                onClick={signOut}
                title="Cerrar sesión"
                className="rounded-full p-2 text-[#2D2D2D]/70 transition-colors hover:bg-[#E5E5E0]/50 hover:text-[#2D2D2D]"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <Link
              to="/auth"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E5E0] bg-white px-3.5 py-1.5 text-xs font-medium text-[#2D2D2D] transition-colors hover:border-[#2D2D2D]"
            >
              <User className="h-3.5 w-3.5" />
              Ingresar
            </Link>
          )}

          <button
            type="button"
            onClick={openDrawer}
            aria-label="Abrir carrito"
            className="relative inline-flex items-center gap-2 rounded-full bg-[#2D2D2D] px-3.5 py-1.5 text-xs font-medium text-[#FAF9F6] transition-all hover:bg-[#2D2D2D]/90"
          >
            <ShoppingBag className="h-4 w-4" />
            <span className="hidden sm:inline">Bolsa</span>
            {totalItems > 0 && (
              <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#9CAF88] px-1 text-[10px] font-semibold text-[#2D2D2D]">
                {totalItems}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Navegación móvil rápida */}
      {isAuthenticated && (
        <div className="flex items-center justify-center gap-6 border-t border-[#E5E5E0]/70 py-2 text-xs md:hidden">
          <NavLink to="/" className={navLinkClass}>
            Colección
          </NavLink>
          <NavLink to="/mis-pedidos" className={navLinkClass}>
            Mis Pedidos
          </NavLink>
          {isAdmin && (
            <NavLink to="/admin" className={navLinkClass}>
              Panel Admin
            </NavLink>
          )}
        </div>
      )}
    </header>
  );
}

import {
  ChevronDown,
  CreditCard,
  LogOut,
  MapPin,
  Menu,
  Package,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useStoreSettings } from '../context/StoreSettingsContext';
import { sanitizeImageUrl } from '../utils/security';

export default function Navbar() {
  const { isAuthenticated, isAdmin, profile, user, signOut } = useAuth();
  const { totalItems, openDrawer } = useCart();
  const { branding } = useStoreSettings();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef(null);

  useEffect(() => {
    function handleOutside(e) {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target)) {
        setAccountMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const navLinkClass = ({ isActive }) =>
    `text-sm transition-colors ${
      isActive ? 'text-[#2D2D2D] font-medium' : 'text-[#2D2D2D]/65 hover:text-[#2D2D2D]'
    }`;

  const displayName =
    profile?.display_name || profile?.full_name || user?.email?.split('@')[0] || 'Mi cuenta';

  async function handleMobileSignOut() {
    setMobileMenuOpen(false);
    await signOut();
  }

  const logoUrl = sanitizeImageUrl(branding?.logo_url);
  const storeName = branding?.store_name || 'Nube & Hilo';
  const initials = branding?.initials || 'N&H';

  return (
    <>
      {branding?.announcement_enabled && branding?.announcement_text && (
        <div className="bg-[#2D2D2D] px-4 py-2 text-center text-[11px] font-medium tracking-wide text-[#FAF9F6]">
          {branding.announcement_text}
        </div>
      )}

      <header className="sticky top-0 z-40 border-b border-[#E5E5E0] bg-[#FAF9F6]/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-10 xl:px-12">
          {/* Logo */}
          <Link
            to="/"
            onClick={() => setMobileMenuOpen(false)}
            className="flex shrink-0 items-center gap-2.5 group"
          >
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={storeName}
                className="h-8 w-8 rounded-full border border-[#E5E5E0] object-cover bg-white"
              />
            ) : (
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#2D2D2D] text-xs font-semibold tracking-wider text-[#FAF9F6] transition-transform group-hover:scale-105">
                {initials}
              </span>
            )}
            <span className="text-base font-semibold tracking-tight text-[#2D2D2D] sm:text-lg">
              {storeName}
            </span>
          </Link>

          {/* Navegación Desktop */}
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
                  `inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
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

          {/* Acciones derecha */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <Link
              to="/search"
              title="Buscar prendas"
              aria-label="Buscar prendas"
              className="flex h-10 w-10 items-center justify-center rounded-full text-[#2D2D2D]/75 transition-colors hover:bg-[#E5E5E0]/50 hover:text-[#2D2D2D]"
            >
              <Search className="h-4 w-4" />
            </Link>

            {/* Auth con menú desplegable de cuenta en md+ */}
            <div className="hidden items-center gap-2 md:flex">
              {isAuthenticated ? (
                <div ref={accountMenuRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setAccountMenuOpen((o) => !o)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E5E0] bg-white px-3.5 py-1.5 text-xs font-medium text-[#2D2D2D] transition-colors hover:border-[#2D2D2D]"
                  >
                    <User className="h-3.5 w-3.5 text-[#9CAF88]" />
                    <span className="max-w-[140px] truncate">{displayName}</span>
                    <ChevronDown className="h-3.5 w-3.5 text-[#2D2D2D]/55" />
                  </button>

                  {accountMenuOpen && (
                    <div className="absolute right-0 top-[calc(100%+8px)] z-50 w-60 overflow-hidden rounded-2xl border border-[#E5E5E0] bg-white p-2 shadow-xl">
                      <div className="border-b border-[#E5E5E0] px-3 py-2.5">
                        <p className="truncate text-xs font-semibold text-[#2D2D2D]">
                          {displayName}
                        </p>
                        <p className="truncate text-[11px] text-[#2D2D2D]/55">{user?.email}</p>
                      </div>
                      <div className="py-1 text-xs">
                        <Link
                          to="/cuenta"
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[#2D2D2D] hover:bg-[#FAF9F6]"
                        >
                          <Settings className="h-3.5 w-3.5 text-[#9CAF88]" />
                          Mi Cuenta y Perfil
                        </Link>
                        <Link
                          to="/cuenta?section=direcciones"
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[#2D2D2D] hover:bg-[#FAF9F6]"
                        >
                          <MapPin className="h-3.5 w-3.5 text-[#9CAF88]" />
                          Mis Direcciones
                        </Link>
                        <Link
                          to="/cuenta?section=pagos"
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[#2D2D2D] hover:bg-[#FAF9F6]"
                        >
                          <CreditCard className="h-3.5 w-3.5 text-[#9CAF88]" />
                          Métodos de Pago
                        </Link>
                        <Link
                          to="/mis-pedidos"
                          onClick={() => setAccountMenuOpen(false)}
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[#2D2D2D] hover:bg-[#FAF9F6]"
                        >
                          <Package className="h-3.5 w-3.5 text-[#9CAF88]" />
                          Mis Pedidos
                        </Link>
                        {isAdmin && (
                          <Link
                            to="/admin"
                            onClick={() => setAccountMenuOpen(false)}
                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 font-medium text-[#2D2D2D] bg-[#9CAF88]/15 hover:bg-[#9CAF88]/25"
                          >
                            <ShieldCheck className="h-3.5 w-3.5 text-[#2D2D2D]" />
                            Panel Admin
                          </Link>
                        )}
                      </div>
                      <div className="border-t border-[#E5E5E0] pt-1">
                        <button
                          type="button"
                          onClick={async () => {
                            setAccountMenuOpen(false);
                            await signOut();
                          }}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-red-600 hover:bg-red-50"
                        >
                          <LogOut className="h-3.5 w-3.5" />
                          Cerrar sesión
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <Link
                  to="/auth"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E5E0] bg-white px-4 py-1.5 text-xs font-medium text-[#2D2D2D] transition-colors hover:border-[#2D2D2D]"
                >
                  <User className="h-3.5 w-3.5" />
                  Ingresar
                </Link>
              )}
            </div>

            {/* Botón Bolsa */}
            <button
              type="button"
              onClick={openDrawer}
              aria-label="Abrir bolsa"
              className="relative inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#2D2D2D] px-3.5 py-2 text-xs font-medium text-[#FAF9F6] transition-all hover:bg-[#2D2D2D]/90"
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="hidden sm:inline">Bolsa</span>
              {totalItems > 0 && (
                <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#9CAF88] px-1 text-[10px] font-semibold text-[#2D2D2D]">
                  {totalItems}
                </span>
              )}
            </button>

            {/* Botón Menú Hamburguesa (solo móvil < md) */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menú"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E5E5E0] bg-white text-[#2D2D2D] transition-colors hover:border-[#2D2D2D] md:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Drawer Móvil */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex justify-end md:hidden">
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-[#2D2D2D]/35 backdrop-blur-[2px]"
          />

          <aside className="relative z-10 flex h-full w-full max-w-[320px] flex-col bg-[#FAF9F6] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E5E5E0] bg-white px-5 py-4">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#2D2D2D] text-[10px] font-semibold text-[#FAF9F6]">
                  N&amp;H
                </span>
                <span className="text-sm font-semibold text-[#2D2D2D]">Menú</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Cerrar menú"
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#2D2D2D]/70 hover:bg-[#FAF9F6]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-1 flex-col justify-between overflow-y-auto p-5">
              <div className="space-y-2">
                {isAuthenticated && (
                  <div className="mb-4 rounded-2xl border border-[#E5E5E0] bg-white p-3.5">
                    <p className="text-[11px] uppercase tracking-wider text-[#2D2D2D]/50">
                      Sesión activa
                    </p>
                    <p className="mt-0.5 truncate text-sm font-semibold text-[#2D2D2D]">
                      {displayName}
                    </p>
                    <p className="truncate text-xs text-[#2D2D2D]/60">{user?.email}</p>
                  </div>
                )}

                <NavLink
                  to="/"
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex min-h-[44px] items-center rounded-2xl px-4 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-[#2D2D2D] text-[#FAF9F6]'
                        : 'bg-white text-[#2D2D2D] border border-[#E5E5E0]'
                    }`
                  }
                >
                  Colección
                </NavLink>

                <NavLink
                  to="/search"
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex min-h-[44px] items-center gap-2 rounded-2xl px-4 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-[#2D2D2D] text-[#FAF9F6]'
                        : 'bg-white text-[#2D2D2D] border border-[#E5E5E0]'
                    }`
                  }
                >
                  <Search className="h-4 w-4" />
                  Buscar prendas
                </NavLink>

                {isAuthenticated && (
                  <>
                    <NavLink
                      to="/cuenta"
                      onClick={() => setMobileMenuOpen(false)}
                      className={({ isActive }) =>
                        `flex min-h-[44px] items-center gap-2 rounded-2xl px-4 text-sm font-medium transition-colors ${
                          isActive
                            ? 'bg-[#2D2D2D] text-[#FAF9F6]'
                            : 'bg-white text-[#2D2D2D] border border-[#E5E5E0]'
                        }`
                      }
                    >
                      <Settings className="h-4 w-4" />
                      Mi Cuenta
                    </NavLink>
                    <NavLink
                      to="/mis-pedidos"
                      onClick={() => setMobileMenuOpen(false)}
                      className={({ isActive }) =>
                        `flex min-h-[44px] items-center gap-2 rounded-2xl px-4 text-sm font-medium transition-colors ${
                          isActive
                            ? 'bg-[#2D2D2D] text-[#FAF9F6]'
                            : 'bg-white text-[#2D2D2D] border border-[#E5E5E0]'
                        }`
                      }
                    >
                      <Package className="h-4 w-4" />
                      Mis Pedidos
                    </NavLink>
                  </>
                )}

                {isAdmin && (
                  <NavLink
                    to="/admin"
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex min-h-[44px] items-center gap-2 rounded-2xl px-4 text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-[#2D2D2D] text-[#FAF9F6]'
                          : 'bg-[#9CAF88]/20 text-[#2D2D2D] border border-[#9CAF88]'
                      }`
                    }
                  >
                    <ShieldCheck className="h-4 w-4" />
                    Panel Admin
                  </NavLink>
                )}
              </div>

              <div className="mt-6 border-t border-[#E5E5E0] pt-4">
                {isAuthenticated ? (
                  <button
                    type="button"
                    onClick={handleMobileSignOut}
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-[#E5E5E0] bg-white px-4 text-xs font-medium text-[#2D2D2D] hover:border-red-300 hover:text-red-600"
                  >
                    <LogOut className="h-4 w-4" />
                    Cerrar sesión
                  </button>
                ) : (
                  <Link
                    to="/auth"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#2D2D2D] px-4 text-xs font-medium text-[#FAF9F6]"
                  >
                    <User className="h-4 w-4" />
                    Ingresar / Registrarse
                  </Link>
                )}
              </div>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}

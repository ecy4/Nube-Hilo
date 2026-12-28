import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Edit3,
  Heart,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  Package,
  Plus,
  Search,
  ShieldCheck,
  Star,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import LocationMap from '../components/LocationMap';
import { useAuth } from '../context/AuthContext';
import { useWishlist } from '../context/WishlistContext';
import { forwardGeocode } from '../services/geocodingService';
import { formatPrice } from '../utils/formatters';
import { sanitizeImageUrl } from '../utils/security';
import {
  deleteUserAddress,
  deleteUserPaymentMethod,
  getUserAddresses,
  getUserPaymentMethods,
  saveUserAddress,
  saveUserPaymentMethod,
  setDefaultAddress,
  setDefaultPaymentMethod,
  updateUserPassword,
  updateUserProfile,
} from '../services/accountService';
import { getFriendlyErrorMessage } from '../utils/security';

const SECTIONS = [
  { id: 'perfil', label: 'Mi Perfil', icon: User },
  { id: 'direcciones', label: 'Mis Direcciones', icon: MapPin },
  { id: 'pagos', label: 'Métodos de Pago', icon: CreditCard },
  { id: 'favoritos', label: 'Favoritos', icon: Heart },
  { id: 'seguridad', label: 'Seguridad y Preferencias', icon: Lock },
];

const EMPTY_ADDRESS = {
  label: 'Casa',
  recipient_name: '',
  phone: '',
  country: 'Colombia',
  department: '',
  city: '',
  neighborhood: '',
  address_line: '',
  details: '',
  lat: 4.711,
  lng: -74.0721,
  is_default: true,
};

export default function AccountPage() {
  const { user, profile, refreshProfile, signOut } = useAuth();
  const { wishlist, removeFavorite } = useWishlist();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawSection = searchParams.get('section');
  const activeSection = SECTIONS.some((s) => s.id === rawSection) ? rawSection : 'perfil';

  function setSection(id) {
    setFeedback({ type: '', text: '' });
    if (id === 'perfil') {
      setSearchParams({});
    } else {
      setSearchParams({ section: id });
    }
  }

  const [feedback, setFeedback] = useState({ type: '', text: '' });

  // Estado: Mi Perfil
  const [profileForm, setProfileForm] = useState({
    full_name: profile?.full_name || '',
    display_name: profile?.display_name || '',
    phone: profile?.phone || '',
    document_id: profile?.document_id || '',
    birth_date: profile?.birth_date || '',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  // Estado: Preferencias
  const [prefs, setPrefs] = useState({
    newsletter: profile?.preferences?.newsletter ?? true,
    order_whatsapp: profile?.preferences?.order_whatsapp ?? true,
    order_email: profile?.preferences?.order_email ?? true,
  });

  // Estado: Mis Direcciones
  const [addresses, setAddresses] = useState([]);
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState(null);
  const [addressForm, setAddressForm] = useState(EMPTY_ADDRESS);
  const [savingAddress, setSavingAddress] = useState(false);
  const [searchingMapAddress, setSearchingMapAddress] = useState(false);
  const [addressGeoNotice, setAddressGeoNotice] = useState('');

  const handleAccountAddressResolved = useCallback((resolved) => {
    setAddressGeoNotice('');
    setAddressForm((prev) => ({
      ...prev,
      country: resolved.country || prev.country,
      department: resolved.department || prev.department,
      city: resolved.city || prev.city,
      neighborhood: resolved.neighborhood || prev.neighborhood,
      address_line: resolved.addressLine || prev.address_line,
    }));
  }, []);

  async function handleLocateTypedAddress() {
    setAddressGeoNotice('');
    setSearchingMapAddress(true);
    try {
      const result = await forwardGeocode({
        addressLine: addressForm.address_line,
        neighborhood: addressForm.neighborhood,
        city: addressForm.city,
        department: addressForm.department,
        country: addressForm.country,
      });
      if (!result) {
        setAddressGeoNotice(
          'No encontramos esa dirección exacta en el mapa. Intenta agregar la ciudad o mueve el pin manualmente.'
        );
        return;
      }
      setAddressForm((prev) => ({ ...prev, lat: result.lat, lng: result.lng }));
    } catch (err) {
      setAddressGeoNotice(err.message || 'No pudimos ubicar la dirección en el mapa.');
    } finally {
      setSearchingMapAddress(false);
    }
  }

  // Estado: Métodos de Pago
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [paymentForm, setPaymentForm] = useState({
    type: 'card',
    label: '',
    brand: 'Visa',
    last4: '',
    phone_account: '',
    is_default: true,
  });
  const [savingPayment, setSavingPayment] = useState(false);

  // Estado: Contraseña
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (!user?.id) return undefined;
    let active = true;
    Promise.all([getUserAddresses(user.id), getUserPaymentMethods(user.id)])
      .then(([addrList, payList]) => {
        if (!active) return;
        setAddresses(addrList);
        setPaymentMethods(payList);
      })
      .catch(() => {
        // Si las tablas aún no se migran, se maneja al intentar guardar
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  async function handleSaveProfile(e) {
    e.preventDefault();
    setFeedback({ type: '', text: '' });
    setSavingProfile(true);
    try {
      await updateUserProfile(user.id, { ...profileForm, preferences: prefs });
      await refreshProfile();
      setFeedback({ type: 'success', text: 'Datos personales actualizados correctamente.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: getFriendlyErrorMessage(err, 'No pudimos actualizar tu perfil.'),
      });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSaveAddress(e) {
    e.preventDefault();
    setFeedback({ type: '', text: '' });
    setSavingAddress(true);
    try {
      await saveUserAddress(user.id, addressForm, editingAddressId);
      const updated = await getUserAddresses(user.id);
      setAddresses(updated);
      setShowAddressForm(false);
      setEditingAddressId(null);
      setAddressForm(EMPTY_ADDRESS);
      setFeedback({ type: 'success', text: 'Dirección guardada en tu libreta de envíos.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: getFriendlyErrorMessage(err, 'No pudimos guardar la dirección.'),
      });
    } finally {
      setSavingAddress(false);
    }
  }

  async function handleSetDefaultAddress(id) {
    try {
      await setDefaultAddress(user.id, id);
      setAddresses(await getUserAddresses(user.id));
    } catch (err) {
      setFeedback({ type: 'error', text: getFriendlyErrorMessage(err) });
    }
  }

  async function handleDeleteAddress(id) {
    if (!window.confirm('¿Eliminar esta dirección guardada?')) return;
    try {
      await deleteUserAddress(id);
      setAddresses((prev) => prev.filter((a) => a.id !== id));
    } catch (err) {
      setFeedback({ type: 'error', text: getFriendlyErrorMessage(err) });
    }
  }

  async function handleSavePaymentMethod(e) {
    e.preventDefault();
    setFeedback({ type: '', text: '' });
    setSavingPayment(true);
    try {
      await saveUserPaymentMethod(user.id, paymentForm);
      setPaymentMethods(await getUserPaymentMethods(user.id));
      setShowPaymentForm(false);
      setPaymentForm({
        type: 'card',
        label: '',
        brand: 'Visa',
        last4: '',
        phone_account: '',
        is_default: true,
      });
      setFeedback({
        type: 'success',
        text: 'Preferencia de pago guardada de forma segura.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: getFriendlyErrorMessage(err, 'No pudimos guardar el método de pago.'),
      });
    } finally {
      setSavingPayment(false);
    }
  }

  async function handleSetDefaultPayment(id) {
    try {
      await setDefaultPaymentMethod(user.id, id);
      setPaymentMethods(await getUserPaymentMethods(user.id));
    } catch (err) {
      setFeedback({ type: 'error', text: getFriendlyErrorMessage(err) });
    }
  }

  async function handleDeletePayment(id) {
    if (!window.confirm('¿Eliminar este método de pago?')) return;
    try {
      await deleteUserPaymentMethod(id);
      setPaymentMethods((prev) => prev.filter((p) => p.id !== id));
    } catch (err) {
      setFeedback({ type: 'error', text: getFriendlyErrorMessage(err) });
    }
  }

  async function handlePasswordUpdate(e) {
    e.preventDefault();
    setFeedback({ type: '', text: '' });
    if (newPassword !== confirmPassword) {
      setFeedback({ type: 'error', text: 'Las contraseñas no coinciden.' });
      return;
    }
    setSavingPassword(true);
    try {
      await updateUserPassword(newPassword);
      setNewPassword('');
      setConfirmPassword('');
      setFeedback({ type: 'success', text: 'Contraseña actualizada correctamente.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: getFriendlyErrorMessage(err, 'No pudimos actualizar tu contraseña.'),
      });
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleSavePreferences() {
    setFeedback({ type: '', text: '' });
    try {
      await updateUserProfile(user.id, { ...profileForm, preferences: prefs });
      await refreshProfile();
      setFeedback({ type: 'success', text: 'Preferencias de notificaciones guardadas.' });
    } catch (err) {
      setFeedback({ type: 'error', text: getFriendlyErrorMessage(err) });
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-6 lg:px-10 xl:px-12">
      <div className="border-b border-[#E5E5E0] pb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-[#2D2D2D] sm:text-3xl">
          Mi Cuenta
        </h1>
        <p className="mt-1 text-sm text-[#2D2D2D]/65">
          Administra tus datos personales, libreta de direcciones, métodos de pago y seguridad.
        </p>
      </div>

      {/* Pestañas horizontales en móvil */}
      <div className="mt-6 flex flex-nowrap gap-2 overflow-x-auto pb-1 no-scrollbar lg:hidden">
        {SECTIONS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setSection(id)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium ${
              activeSection === id
                ? 'bg-[#2D2D2D] text-[#FAF9F6]'
                : 'border border-[#E5E5E0] bg-white text-[#2D2D2D]'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
        <Link
          to="/mis-pedidos"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#E5E5E0] bg-white px-4 py-2 text-xs font-medium text-[#2D2D2D]"
        >
          <Package className="h-3.5 w-3.5 text-[#9CAF88]" />
          Mis Pedidos
        </Link>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Sidebar Desktop */}
        <aside className="hidden lg:col-span-3 lg:block">
          <div className="sticky top-24 space-y-1.5 rounded-3xl border border-[#E5E5E0] bg-white p-4">
            <div className="mb-3 border-b border-[#E5E5E0] px-3 pb-3">
              <p className="truncate text-sm font-semibold text-[#2D2D2D]">
                {profile?.display_name || profile?.full_name || user?.email?.split('@')[0]}
              </p>
              <p className="truncate text-xs text-[#2D2D2D]/55">{user?.email}</p>
            </div>

            {SECTIONS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setSection(id)}
                className={`flex w-full items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-left text-xs font-medium transition-colors ${
                  activeSection === id
                    ? 'bg-[#2D2D2D] text-[#FAF9F6]'
                    : 'text-[#2D2D2D]/80 hover:bg-[#FAF9F6]'
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            ))}

            <Link
              to="/mis-pedidos"
              className="flex w-full items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-xs font-medium text-[#2D2D2D]/80 hover:bg-[#FAF9F6]"
            >
              <Package className="h-4 w-4 text-[#9CAF88]" />
              Mis Pedidos
            </Link>
          </div>
        </aside>

        {/* Contenido principal */}
        <div className="lg:col-span-9">
          {feedback.text && (
            <div
              className={`mb-6 flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-xs ${
                feedback.type === 'success'
                  ? 'border-[#9CAF88] bg-[#9CAF88]/20 text-[#2D2D2D]'
                  : 'border-red-200 bg-red-50 text-red-700'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2D2D2D]" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* 1. MI PERFIL */}
          {activeSection === 'perfil' && (
            <section className="rounded-3xl border border-[#E5E5E0] bg-white p-6 sm:p-8">
              <h2 className="text-lg font-semibold text-[#2D2D2D]">Datos Personales</h2>
              <p className="mt-1 text-xs text-[#2D2D2D]/60">
                Esta información se usará para agilizar tus compras y entregas.
              </p>

              <form onSubmit={handleSaveProfile} className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                    Nombre completo
                  </label>
                  <input
                    required
                    value={profileForm.full_name}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, full_name: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                    Nombre visible / Apodo
                  </label>
                  <input
                    value={profileForm.display_name}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, display_name: e.target.value }))
                    }
                    placeholder="Cómo quieres aparecer en la tienda"
                    className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                    Teléfono / WhatsApp
                  </label>
                  <input
                    value={profileForm.phone}
                    onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="+57 300 123 4567"
                    className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                    Documento de identidad (opcional para facturación)
                  </label>
                  <input
                    value={profileForm.document_id}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, document_id: e.target.value }))
                    }
                    placeholder="CC / CE / NIT"
                    className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                    Fecha de nacimiento
                  </label>
                  <input
                    type="date"
                    value={profileForm.birth_date || ''}
                    onChange={(e) =>
                      setProfileForm((p) => ({ ...p, birth_date: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                    Correo electrónico (cuenta verificada)
                  </label>
                  <input
                    disabled
                    value={user?.email || ''}
                    className="w-full cursor-not-allowed rounded-xl border border-[#E5E5E0] bg-[#E5E5E0]/35 px-3.5 py-2.5 text-sm text-[#2D2D2D]/60"
                  />
                </div>

                <div className="pt-2 sm:col-span-2">
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="min-h-[44px] rounded-full bg-[#2D2D2D] px-6 py-2.5 text-xs font-medium text-[#FAF9F6] hover:bg-[#2D2D2D]/90 disabled:opacity-50"
                  >
                    {savingProfile ? 'Guardando...' : 'Guardar cambios'}
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* 2. MIS DIRECCIONES */}
          {activeSection === 'direcciones' && (
            <section className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#E5E5E0] bg-white p-6">
                <div>
                  <h2 className="text-lg font-semibold text-[#2D2D2D]">Libreta de Direcciones</h2>
                  <p className="mt-1 text-xs text-[#2D2D2D]/60">
                    Guarda Casa, Oficina o direcciones frecuentes con pin exacto en mapa para
                    elegirlas en 1 clic durante el checkout.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingAddressId(null);
                    setAddressForm({
                      ...EMPTY_ADDRESS,
                      recipient_name: profile?.full_name || '',
                      phone: profile?.phone || '',
                      is_default: addresses.length === 0,
                    });
                    setShowAddressForm((v) => !v);
                  }}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#2D2D2D] px-4 py-2 text-xs font-medium text-[#FAF9F6]"
                >
                  {showAddressForm ? (
                    <>
                      <X className="h-4 w-4" />
                      Cancelar
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" />
                      Nueva dirección
                    </>
                  )}
                </button>
              </div>

              {showAddressForm && (
                <form
                  onSubmit={handleSaveAddress}
                  className="space-y-4 rounded-3xl border border-[#E5E5E0] bg-white p-6"
                >
                  <h3 className="text-sm font-semibold text-[#2D2D2D]">
                    {editingAddressId ? 'Editar dirección' : 'Agregar dirección de envío'}
                  </h3>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                        Etiqueta (ej. Casa, Oficina, Casa de mamá)
                      </label>
                      <input
                        required
                        value={addressForm.label}
                        onChange={(e) =>
                          setAddressForm((a) => ({ ...a, label: e.target.value }))
                        }
                        className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                        Nombre de quien recibe
                      </label>
                      <input
                        required
                        value={addressForm.recipient_name}
                        onChange={(e) =>
                          setAddressForm((a) => ({ ...a, recipient_name: e.target.value }))
                        }
                        className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                        Teléfono de contacto
                      </label>
                      <input
                        required
                        value={addressForm.phone}
                        onChange={(e) =>
                          setAddressForm((a) => ({ ...a, phone: e.target.value }))
                        }
                        className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                        País
                      </label>
                      <input
                        required
                        value={addressForm.country}
                        onChange={(e) =>
                          setAddressForm((a) => ({ ...a, country: e.target.value }))
                        }
                        className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                        Departamento
                      </label>
                      <input
                        required
                        value={addressForm.department}
                        onChange={(e) =>
                          setAddressForm((a) => ({ ...a, department: e.target.value }))
                        }
                        placeholder="Ej. Cundinamarca / Antioquia"
                        className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                        Ciudad
                      </label>
                      <input
                        required
                        value={addressForm.city}
                        onChange={(e) =>
                          setAddressForm((a) => ({ ...a, city: e.target.value }))
                        }
                        placeholder="Ej. Bogotá / Medellín"
                        className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                        Barrio
                      </label>
                      <input
                        required
                        value={addressForm.neighborhood}
                        onChange={(e) =>
                          setAddressForm((a) => ({ ...a, neighborhood: e.target.value }))
                        }
                        placeholder="Ej. Chapinero / El Poblado"
                        className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
                      />
                    </div>
                    <div>
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <label className="block text-xs font-medium text-[#2D2D2D]/75">
                          Dirección exacta
                        </label>
                        <button
                          type="button"
                          disabled={searchingMapAddress}
                          onClick={handleLocateTypedAddress}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2D2D2D] underline underline-offset-4 hover:text-[#9CAF88] disabled:opacity-50"
                        >
                          {searchingMapAddress ? (
                            <>
                              <Loader2 className="h-3 w-3 animate-spin" />
                              Buscando...
                            </>
                          ) : (
                            <>
                              <Search className="h-3 w-3" />
                              Ubicar dirección en el mapa
                            </>
                          )}
                        </button>
                      </div>
                      <input
                        required
                        value={addressForm.address_line}
                        onChange={(e) =>
                          setAddressForm((a) => ({ ...a, address_line: e.target.value }))
                        }
                        placeholder="Carrera 7 # 64 - 32"
                        className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                        Apto / Torre / Indicaciones
                      </label>
                      <input
                        value={addressForm.details}
                        onChange={(e) =>
                          setAddressForm((a) => ({ ...a, details: e.target.value }))
                        }
                        className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
                      />
                    </div>
                  </div>

                  {addressGeoNotice && (
                    <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{addressGeoNotice}</span>
                    </div>
                  )}

                  <LocationMap
                    latitude={addressForm.lat}
                    longitude={addressForm.lng}
                    onChange={(lat, lng) => setAddressForm((a) => ({ ...a, lat, lng }))}
                    onAddressResolved={handleAccountAddressResolved}
                    draggable={true}
                  />

                  <label className="flex items-center gap-2 text-xs text-[#2D2D2D]">
                    <input
                      type="checkbox"
                      checked={addressForm.is_default}
                      onChange={(e) =>
                        setAddressForm((a) => ({ ...a, is_default: e.target.checked }))
                      }
                      className="h-4 w-4 accent-[#2D2D2D]"
                    />
                    Usar como dirección predeterminada
                  </label>

                  <button
                    type="submit"
                    disabled={savingAddress}
                    className="min-h-[44px] rounded-full bg-[#2D2D2D] px-6 py-2.5 text-xs font-medium text-[#FAF9F6]"
                  >
                    {savingAddress ? 'Guardando...' : 'Guardar dirección'}
                  </button>
                </form>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {addresses.length === 0 ? (
                  <div className="sm:col-span-2 rounded-3xl border border-[#E5E5E0] bg-white p-10 text-center text-xs text-[#2D2D2D]/60">
                    Aún no tienes direcciones guardadas. Agrega tu primera dirección para agilizar
                    tus envíos.
                  </div>
                ) : (
                  addresses.map((addr) => (
                    <div
                      key={addr.id}
                      className={`flex flex-col justify-between rounded-3xl border bg-white p-5 ${
                        addr.is_default ? 'border-[#2D2D2D]' : 'border-[#E5E5E0]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[#2D2D2D]">{addr.label}</span>
                          {addr.is_default && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#9CAF88]/25 px-2.5 py-0.5 text-[11px] font-medium text-[#2D2D2D]">
                              <Star className="h-3 w-3 fill-[#2D2D2D]" />
                              Predeterminada
                            </span>
                          )}
                        </div>
                        <p className="mt-2 text-xs font-medium text-[#2D2D2D]">
                          {addr.recipient_name} • {addr.phone}
                        </p>
                        <p className="mt-1 text-xs text-[#2D2D2D]/75">
                          {addr.address_line}, {addr.neighborhood}
                        </p>
                        <p className="text-xs text-[#2D2D2D]/60">
                          {addr.city}, {addr.department} ({addr.country})
                        </p>
                        {addr.details && (
                          <p className="mt-1 text-[11px] text-[#2D2D2D]/55">{addr.details}</p>
                        )}
                      </div>

                      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#E5E5E0] pt-3 text-xs">
                        {!addr.is_default && (
                          <button
                            type="button"
                            onClick={() => handleSetDefaultAddress(addr.id)}
                            className="font-medium text-[#2D2D2D] underline underline-offset-4"
                          >
                            Marcar predeterminada
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingAddressId(addr.id);
                            setAddressForm(addr);
                            setShowAddressForm(true);
                          }}
                          className="ml-auto inline-flex items-center gap-1 text-[#2D2D2D]/70 hover:text-[#2D2D2D]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteAddress(addr.id)}
                          className="inline-flex items-center gap-1 text-red-600/80 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Eliminar
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          )}

          {/* 3. MÉTODOS DE PAGO (SEGUROS) */}
          {activeSection === 'pagos' && (
            <section className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#E5E5E0] bg-white p-6">
                <div>
                  <h2 className="text-lg font-semibold text-[#2D2D2D]">Métodos de Pago</h2>
                  <p className="mt-1 text-xs text-[#2D2D2D]/60">
                    Guarda tus preferencias de pago (Tarjeta con últimos 4 dígitos, Nequi,
                    Daviplata o PSE). Nunca almacenamos números completos ni códigos CVV.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPaymentForm((v) => !v)}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#2D2D2D] px-4 py-2 text-xs font-medium text-[#FAF9F6]"
                >
                  {showPaymentForm ? (
                    <>
                      <X className="h-4 w-4" />
                      Cancelar
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" />
                      Agregar método
                    </>
                  )}
                </button>
              </div>

              <div className="flex items-start gap-2.5 rounded-2xl border border-[#9CAF88]/60 bg-[#9CAF88]/15 px-4 py-3 text-xs text-[#2D2D2D]">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#2D2D2D]" />
                <span>
                  Cumplimiento PCI-DSS: solo almacenamos alias, franquicia y los últimos 4 dígitos
                  como referencia visual. La tokenización real se realiza directamente con Wompi o
                  Mercado Pago.
                </span>
              </div>

              {showPaymentForm && (
                <form
                  onSubmit={handleSavePaymentMethod}
                  className="space-y-4 rounded-3xl border border-[#E5E5E0] bg-white p-6"
                >
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                        Tipo de método
                      </label>
                      <select
                        value={paymentForm.type}
                        onChange={(e) =>
                          setPaymentForm((p) => ({ ...p, type: e.target.value }))
                        }
                        className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
                      >
                        <option value="card">Tarjeta (Referencia últimos 4 dígitos)</option>
                        <option value="nequi">Nequi</option>
                        <option value="daviplata">Daviplata</option>
                        <option value="pse">PSE (Banco preferido)</option>
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                        Alias (ej. Mi Visa Personal / Nequi principal)
                      </label>
                      <input
                        required
                        value={paymentForm.label}
                        onChange={(e) =>
                          setPaymentForm((p) => ({ ...p, label: e.target.value }))
                        }
                        placeholder="Tarjeta personal"
                        className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
                      />
                    </div>

                    {paymentForm.type === 'card' ? (
                      <>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                            Franquicia
                          </label>
                          <select
                            value={paymentForm.brand}
                            onChange={(e) =>
                              setPaymentForm((p) => ({ ...p, brand: e.target.value }))
                            }
                            className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
                          >
                            <option value="Visa">Visa</option>
                            <option value="Mastercard">Mastercard</option>
                            <option value="Amex">American Express</option>
                          </select>
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                            Últimos 4 dígitos únicamente
                          </label>
                          <input
                            required
                            maxLength={4}
                            pattern="[0-9]{4}"
                            value={paymentForm.last4}
                            onChange={(e) =>
                              setPaymentForm((p) => ({
                                ...p,
                                last4: e.target.value.replace(/\D/g, '').slice(0, 4),
                              }))
                            }
                            placeholder="4242"
                            className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm font-mono focus:border-[#2D2D2D] focus:outline-none"
                          />
                        </div>
                      </>
                    ) : (
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                          {paymentForm.type === 'pse'
                            ? 'Banco preferido (ej. Bancolombia, Davivienda)'
                            : 'Número celular asociado'}
                        </label>
                        <input
                          required
                          value={paymentForm.phone_account}
                          onChange={(e) =>
                            setPaymentForm((p) => ({ ...p, phone_account: e.target.value }))
                          }
                          placeholder={
                            paymentForm.type === 'pse' ? 'Bancolombia' : '300 123 4567'
                          }
                          className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
                        />
                      </div>
                    )}
                  </div>

                  <label className="flex items-center gap-2 text-xs text-[#2D2D2D]">
                    <input
                      type="checkbox"
                      checked={paymentForm.is_default}
                      onChange={(e) =>
                        setPaymentForm((p) => ({ ...p, is_default: e.target.checked }))
                      }
                      className="h-4 w-4 accent-[#2D2D2D]"
                    />
                    Establecer como método predeterminado
                  </label>

                  <button
                    type="submit"
                    disabled={savingPayment}
                    className="min-h-[44px] rounded-full bg-[#2D2D2D] px-6 py-2.5 text-xs font-medium text-[#FAF9F6]"
                  >
                    {savingPayment ? 'Guardando...' : 'Guardar método'}
                  </button>
                </form>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {paymentMethods.length === 0 ? (
                  <div className="sm:col-span-2 rounded-3xl border border-[#E5E5E0] bg-white p-10 text-center text-xs text-[#2D2D2D]/60">
                    No tienes métodos de pago guardados todavía.
                  </div>
                ) : (
                  paymentMethods.map((pm) => (
                    <div
                      key={pm.id}
                      className={`flex flex-col justify-between rounded-3xl border bg-white p-5 ${
                        pm.is_default ? 'border-[#2D2D2D]' : 'border-[#E5E5E0]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[#2D2D2D]">{pm.label}</span>
                          {pm.is_default && (
                            <span className="rounded-full bg-[#9CAF88]/25 px-2.5 py-0.5 text-[11px] font-medium text-[#2D2D2D]">
                              Predeterminado
                            </span>
                          )}
                        </div>
                        <p className="mt-2 text-xs uppercase tracking-wider text-[#2D2D2D]/60">
                          {pm.type === 'card'
                            ? `${pm.brand || 'Tarjeta'} •••• ${pm.last4}`
                            : `${pm.type.toUpperCase()} • ${pm.phone_account}`}
                        </p>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-[#E5E5E0] pt-3 text-xs">
                        {!pm.is_default ? (
                          <button
                            type="button"
                            onClick={() => handleSetDefaultPayment(pm.id)}
                            className="font-medium text-[#2D2D2D] underline underline-offset-4"
                          >
                            Usar como predeterminado
                          </button>
                        ) : (
                          <span className="text-[#2D2D2D]/45">Activo</span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeletePayment(pm.id)}
                          className="inline-flex items-center gap-1 text-red-600/80 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Eliminar
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          )}

          {/* 4. FAVORITOS */}
          {activeSection === 'favoritos' && (
            <section className="space-y-5">
              <div className="rounded-3xl border border-[#E5E5E0] bg-white p-6">
                <h2 className="text-lg font-semibold text-[#2D2D2D]">
                  Mis Favoritos ({wishlist.length})
                </h2>
                <p className="mt-1 text-xs text-[#2D2D2D]/60">
                  Prendas que guardaste con el corazón para revisar o comprar después.
                </p>
              </div>

              {wishlist.length === 0 ? (
                <div className="rounded-3xl border border-[#E5E5E0] bg-white p-12 text-center">
                  <Heart className="mx-auto h-8 w-8 text-[#D4C5B9]" />
                  <p className="mt-3 text-sm font-medium text-[#2D2D2D]">
                    Tu lista de favoritos está vacía
                  </p>
                  <Link
                    to="/"
                    className="mt-4 inline-flex min-h-[42px] items-center rounded-full bg-[#2D2D2D] px-5 text-xs font-medium text-[#FAF9F6]"
                  >
                    Explorar prendas
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {wishlist.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-col overflow-hidden rounded-3xl border border-[#E5E5E0] bg-white"
                    >
                      <Link
                        to={`/producto/${item.slug || item.id}`}
                        className="aspect-[4/5] overflow-hidden bg-[#FAF9F6]"
                      >
                        <img
                          src={sanitizeImageUrl(
                            item.image,
                            'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=400&q=75'
                          )}
                          alt={item.name}
                          className="h-full w-full object-cover object-center transition-transform duration-500 hover:scale-105"
                        />
                      </Link>
                      <div className="flex flex-1 flex-col justify-between p-4">
                        <div>
                          <p className="text-[11px] uppercase tracking-wider text-[#2D2D2D]/50">
                            {item.category}
                          </p>
                          <Link
                            to={`/producto/${item.slug || item.id}`}
                            className="mt-0.5 block text-sm font-medium text-[#2D2D2D] hover:underline"
                          >
                            {item.name}
                          </Link>
                          <p className="mt-1 text-sm font-semibold text-[#2D2D2D]">
                            {formatPrice(item.price)}
                          </p>
                        </div>

                        <div className="mt-3 flex items-center gap-2">
                          <Link
                            to={`/producto/${item.slug || item.id}`}
                            className="flex min-h-[40px] flex-1 items-center justify-center rounded-full bg-[#2D2D2D] text-xs font-medium text-[#FAF9F6]"
                          >
                            Ver prenda
                          </Link>
                          <button
                            type="button"
                            onClick={() => removeFavorite(item.id)}
                            title="Quitar de favoritos"
                            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E5E5E0] text-[#2D2D2D]/60 hover:border-red-200 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* 5. SEGURIDAD Y PREFERENCIAS */}
          {activeSection === 'seguridad' && (
            <div className="space-y-6">
              <section className="rounded-3xl border border-[#E5E5E0] bg-white p-6 sm:p-8">
                <h2 className="text-lg font-semibold text-[#2D2D2D]">Cambiar Contraseña</h2>
                <form
                  onSubmit={handlePasswordUpdate}
                  className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2"
                >
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                      Nueva contraseña
                    </label>
                    <input
                      required
                      minLength={6}
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Mínimo 6 caracteres"
                      className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                      Confirmar nueva contraseña
                    </label>
                    <input
                      required
                      minLength={6}
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repite la contraseña"
                      className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:border-[#2D2D2D] focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <button
                      type="submit"
                      disabled={savingPassword}
                      className="min-h-[44px] rounded-full bg-[#2D2D2D] px-6 py-2.5 text-xs font-medium text-[#FAF9F6]"
                    >
                      {savingPassword ? 'Actualizando...' : 'Actualizar contraseña'}
                    </button>
                  </div>
                </form>
              </section>

              <section className="rounded-3xl border border-[#E5E5E0] bg-white p-6 sm:p-8">
                <h2 className="text-lg font-semibold text-[#2D2D2D]">
                  Preferencias de Notificaciones
                </h2>
                <div className="mt-4 space-y-3">
                  {[
                    {
                      key: 'newsletter',
                      title: 'Novedades y lanzamientos por correo',
                      desc: 'Recibe acceso anticipado a nuevas cápsulas y cupones.',
                    },
                    {
                      key: 'order_whatsapp',
                      title: 'Alertas de envío por WhatsApp',
                      desc: 'Avisos cuando tu pedido cambie a En preparación o Enviado.',
                    },
                    {
                      key: 'order_email',
                      title: 'Comprobantes y estado por correo',
                      desc: 'Resumen de compras y actualizaciones de entrega por email.',
                    },
                  ].map((item) => (
                    <label
                      key={item.key}
                      className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-[#E5E5E0] bg-[#FAF9F6] p-4"
                    >
                      <div>
                        <p className="text-sm font-medium text-[#2D2D2D]">{item.title}</p>
                        <p className="text-xs text-[#2D2D2D]/60">{item.desc}</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={Boolean(prefs[item.key])}
                        onChange={(e) =>
                          setPrefs((prev) => ({ ...prev, [item.key]: e.target.checked }))
                        }
                        className="h-5 w-5 accent-[#2D2D2D]"
                      />
                    </label>
                  ))}
                </div>
                <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
                  <button
                    type="button"
                    onClick={handleSavePreferences}
                    className="min-h-[44px] rounded-full bg-[#2D2D2D] px-6 py-2.5 text-xs font-medium text-[#FAF9F6]"
                  >
                    Guardar preferencias
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      await signOut();
                      navigate('/');
                    }}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-red-200 bg-red-50 px-5 py-2.5 text-xs font-medium text-red-700 hover:bg-red-100"
                  >
                    <LogOut className="h-4 w-4" />
                    Cerrar sesión en este dispositivo
                  </button>
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

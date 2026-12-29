import { ArrowRight, Lock, Mail, User } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { isSupabaseConfigured } from '../lib/supabase';
import {
  getFriendlyErrorMessage,
  sanitizeRedirectPath,
  validateStrongPassword,
} from '../utils/security';

export default function AuthPage() {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { signIn, signUp } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTo = sanitizeRedirectPath(searchParams.get('redirect'), '/');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);

    try {
      if (mode === 'login') {
        await signIn(email.trim(), password);
        navigate(redirectTo, { replace: true });
      } else {
        const pwdCheck = validateStrongPassword(password);
        if (!pwdCheck.valid) {
          throw new Error(pwdCheck.error);
        }
        const res = await signUp({ email: email.trim(), password, fullName: fullName.trim() });
        if (res?.session) {
          navigate(redirectTo, { replace: true });
        } else {
          setMessage(
            'Cuenta creada. Revisa tu correo para confirmar tu cuenta antes de iniciar sesión.'
          );
          setMode('login');
        }
      }
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'No pudimos completar la autenticación.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md items-center px-4 py-12">
      <div className="w-full rounded-3xl border border-[#E5E5E0] bg-white p-8 shadow-sm">
        <div className="text-center">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#2D2D2D] text-xs font-semibold text-[#FAF9F6]">
            N&amp;H
          </span>
          <h1 className="mt-4 text-2xl font-semibold text-[#2D2D2D]">
            {mode === 'login' ? 'Bienvenido de nuevo' : 'Crear tu cuenta'}
          </h1>
          <p className="mt-1 text-xs text-[#2D2D2D]/60">
            {mode === 'login'
              ? 'Accede a tu historial de pedidos y compras.'
              : 'Únete a Nube & Hilo para gestionar tus envíos.'}
          </p>
        </div>

        {!isSupabaseConfigured && (
          <div className="mt-5 rounded-2xl border border-[#D4C5B9] bg-[#D4C5B9]/20 p-3 text-xs text-[#2D2D2D]">
            Supabase aún no está configurado en <code>.env</code>. Agrega tus credenciales para
            habilitar el registro e inicio de sesión.
          </div>
        )}

        <div className="mt-6 grid grid-cols-2 rounded-full border border-[#E5E5E0] bg-[#FAF9F6] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`rounded-full py-2 text-xs font-medium transition-all ${
              mode === 'login' ? 'bg-white text-[#2D2D2D] shadow-sm' : 'text-[#2D2D2D]/60'
            }`}
          >
            Iniciar Sesión
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`rounded-full py-2 text-xs font-medium transition-all ${
              mode === 'register' ? 'bg-white text-[#2D2D2D] shadow-sm' : 'text-[#2D2D2D]/60'
            }`}
          >
            Registrarse
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {mode === 'register' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
                Nombre completo
              </label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#2D2D2D]/40" />
                <input
                  required
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Camila Restrepo"
                  className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] py-2.5 pl-10 pr-4 text-sm focus:border-[#2D2D2D] focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
              Correo electrónico
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#2D2D2D]/40" />
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="correo@ejemplo.com"
                className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] py-2.5 pl-10 pr-4 text-sm focus:border-[#2D2D2D] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#2D2D2D]/75">
              Contraseña
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#2D2D2D]/40" />
              <input
                required
                minLength={mode === 'register' ? 8 : 6}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  mode === 'register'
                    ? 'Mínimo 8 caracteres (letras y números)'
                    : 'Ingresa tu contraseña'
                }
                className="w-full rounded-xl border border-[#E5E5E0] bg-[#FAF9F6] py-2.5 pl-10 pr-4 text-sm focus:border-[#2D2D2D] focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}

          {message && (
            <div className="rounded-xl border border-[#9CAF88] bg-[#9CAF88]/20 px-3.5 py-2.5 text-xs text-[#2D2D2D]">
              {message}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#2D2D2D] px-6 py-3 text-xs font-medium text-[#FAF9F6] transition-all hover:bg-[#2D2D2D]/90 disabled:opacity-60"
          >
            {submitting
              ? 'Procesando...'
              : mode === 'login'
              ? 'Ingresar'
              : 'Crear cuenta'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}

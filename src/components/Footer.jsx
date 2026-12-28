import { useStoreSettings } from '../context/StoreSettingsContext';
import { formatPrice } from '../utils/formatters';
import { sanitizeImageUrl } from '../utils/security';

const CURRENT_YEAR = new Date().getFullYear();

export default function Footer() {
  const { branding, enabledPaymentMethods, freeShippingThreshold, whatsappNumber } =
    useStoreSettings();

  const storeName = branding?.store_name || 'Nube & Hilo';
  const description =
    branding?.footer_description ||
    'Prendas esenciales diseñadas con calma, fibras naturales y siluetas atemporales.';
  const instagramUrl = sanitizeImageUrl(branding?.instagram_url);
  const tiktokUrl = sanitizeImageUrl(branding?.tiktok_url);
  const cleanWhatsapp = String(whatsappNumber || '').replace(/\D/g, '');

  return (
    <footer className="mt-20 border-t border-[#2E2E2B] bg-[#1E1E1C] text-[#FAF9F6]">
      <div className="mx-auto w-full max-w-[1440px] px-4 py-10 sm:px-6 lg:px-10 xl:px-12">
        <div className="flex flex-col items-center justify-between gap-6 text-center sm:flex-row sm:text-left">
          <div>
            <p className="text-sm font-semibold tracking-tight text-[#FAF9F6]">
              {storeName}
            </p>
            <p className="mt-1 max-w-md text-xs text-[#C8C3BC]">{description}</p>

            {(instagramUrl || tiktokUrl || cleanWhatsapp) && (
              <div className="mt-3 flex flex-wrap items-center justify-center gap-3 text-xs font-medium text-[#C8C3BC] sm:justify-start">
                {instagramUrl && (
                  <a
                    href={instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline underline-offset-4 transition-colors hover:text-[#FAF9F6]"
                  >
                    Instagram
                  </a>
                )}
                {tiktokUrl && (
                  <a
                    href={tiktokUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline underline-offset-4 transition-colors hover:text-[#FAF9F6]"
                  >
                    TikTok
                  </a>
                )}
                {cleanWhatsapp && (
                  <a
                    href={`https://wa.me/${cleanWhatsapp}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline underline-offset-4 transition-colors hover:text-[#FAF9F6]"
                  >
                    WhatsApp
                  </a>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-col items-center gap-2.5 sm:items-end">
            {enabledPaymentMethods.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-1.5 sm:justify-end">
                {enabledPaymentMethods.map((pm) => (
                  <span
                    key={pm.id}
                    className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-[#FAF9F6]"
                  >
                    {pm.label}
                  </span>
                ))}
              </div>
            )}
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-[#C8C3BC] sm:justify-end">
              <span>Envío gratis desde {formatPrice(freeShippingThreshold)}</span>
              <span>•</span>
              <span>
                © {CURRENT_YEAR} {storeName}
              </span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}

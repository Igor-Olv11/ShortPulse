import { QRCodeSVG } from 'qrcode.react';
import { X } from 'lucide-react';
import { ShortLink } from '../types/api';

interface QrModalProps {
  link: ShortLink | null;
  onClose: () => void;
}

export function QrModal({ link, onClose }: QrModalProps) {
  if (!link) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-sm w-full p-6 relative">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 text-slate-400 hover:text-white"
          aria-label="Fechar modal"
        >
          <X className="w-5 h-5" />
        </button>

        <h3 className="text-lg font-semibold mb-1">QR Code do Link</h3>
        <p className="text-xs text-slate-400 break-all mb-5">{link.short_url}</p>

        <div className="bg-white p-5 rounded-xl flex items-center justify-center mx-auto w-fit">
          <QRCodeSVG value={link.short_url} size={192} />
        </div>

        <p className="text-xs text-slate-400 text-center mt-4">
          Aponte a câmera para testar o redirecionamento 302 com analytics.
        </p>
      </div>
    </div>
  );
}

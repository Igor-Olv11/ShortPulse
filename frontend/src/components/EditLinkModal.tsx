import { FormEvent, useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { api, ApiError } from '../services/api';
import { ShortLink } from '../types/api';

interface EditLinkModalProps {
  link: ShortLink | null;
  onClose: () => void;
  onUpdated: (link: ShortLink) => void;
}

export function EditLinkModal({ link, onClose, onUpdated }: EditLinkModalProps) {
  const [urlOriginal, setUrlOriginal] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (link) {
      setUrlOriginal(link.url_original);
      setError(null);
    }
  }, [link]);

  if (!link) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!link) return;

    setLoading(true);
    setError(null);
    try {
      const { link: updated } = await api.updateLink(link.id, {
        url_original: urlOriginal.trim()
      });
      onUpdated(updated);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Erro ao atualizar o link.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full p-6 relative">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 text-slate-400 hover:text-white"
          aria-label="Fechar"
        >
          <X className="w-5 h-5" />
        </button>

        <h3 className="text-lg font-semibold mb-1">Editar destino</h3>
        <p className="text-xs text-indigo-400 mb-4">{link.short_url}</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">
              Nova URL de destino
            </label>
            <input
              type="url"
              required
              value={urlOriginal}
              onChange={(e) => setUrlOriginal(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-100 focus:outline-none focus:border-indigo-500"
            />
          </div>

          {error && (
            <p className="text-sm text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-700 text-sm text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-medium text-white disabled:opacity-50"
            >
              {loading ? 'Salvando...' : 'Salvar alterações'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

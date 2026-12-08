import { FormEvent, useState } from 'react';
import { Plus, Sparkles } from 'lucide-react';
import { api, ApiError } from '../services/api';
import { ShortLink } from '../types/api';

interface LinkFormProps {
  onCreated: (link: ShortLink) => void;
}

export function LinkForm({ onCreated }: LinkFormProps) {
  const [urlOriginal, setUrlOriginal] = useState('');
  const [alias, setAlias] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const payload: { url_original: string; alias?: string; expira_em?: string | null } = {
        url_original: urlOriginal.trim()
      };
      if (alias.trim()) {
        payload.alias = alias.trim();
      }
      if (expiresAt) {
        payload.expira_em = new Date(expiresAt).toISOString();
      }

      const { link } = await api.createLink(payload);
      onCreated(link);
      setUrlOriginal('');
      setAlias('');
      setExpiresAt('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível criar o link.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl"
    >
      <div className="flex items-center gap-2 mb-4">
        <Sparkles className="w-5 h-5 text-indigo-400" />
        <h2 className="text-lg font-semibold">Encurtar nova URL</h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        <div className="md:col-span-6">
          <label className="block text-xs font-medium text-slate-400 mb-1.5">
            URL de destino *
          </label>
          <input
            type="url"
            required
            placeholder="https://exemplo.com/artigo-muito-longo"
            value={urlOriginal}
            onChange={(e) => setUrlOriginal(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="md:col-span-3">
          <label className="block text-xs font-medium text-slate-400 mb-1.5">
            Alias personalizado (opcional)
          </label>
          <input
            type="text"
            placeholder="meu-link"
            value={alias}
            onChange={(e) => setAlias(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="md:col-span-3">
          <label className="block text-xs font-medium text-slate-400 mb-1.5">
            Expira em (opcional)
          </label>
          <input
            type="datetime-local"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-100 focus:outline-none focus:border-indigo-500"
          />
        </div>
      </div>

      {error && (
        <p className="mt-3 text-sm text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      <div className="mt-4 flex justify-end">
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-medium text-sm transition"
        >
          <Plus className="w-4 h-4" />
          {loading ? 'Encurtando...' : 'Encurtar URL'}
        </button>
      </div>
    </form>
  );
}

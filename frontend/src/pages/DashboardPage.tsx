import { useEffect, useState } from 'react';
import { Link2, MousePointerClick, ShieldCheck } from 'lucide-react';
import { api, ApiError } from '../services/api';
import { ShortLink } from '../types/api';
import { Layout } from '../components/Layout';
import { LinkForm } from '../components/LinkForm';
import { LinkTable } from '../components/LinkTable';
import { QrModal } from '../components/QrModal';
import { EditLinkModal } from '../components/EditLinkModal';

export function DashboardPage() {
  const [links, setLinks] = useState<ShortLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [qrLink, setQrLink] = useState<ShortLink | null>(null);
  const [editingLink, setEditingLink] = useState<ShortLink | null>(null);

  useEffect(() => {
    api
      .listLinks()
      .then((res) => setLinks(res.links))
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : 'Erro ao carregar links.')
      )
      .finally(() => setLoading(false));
  }, []);

  async function handleToggleActive(link: ShortLink) {
    try {
      const { link: updated } = await api.updateLink(link.id, { ativo: !link.ativo });
      setLinks((prev) => prev.map((item) => (item.id === link.id ? updated : item)));
    } catch (err) {
      alert(err instanceof ApiError ? err.message : 'Erro ao alterar status.');
    }
  }

  async function handleDelete(link: ShortLink) {
    if (!confirm(`Deseja realmente excluir o link /${link.codigo}?`)) return;
    try {
      await api.deleteLink(link.id);
      setLinks((prev) => prev.filter((item) => item.id !== link.id));
    } catch (err) {
      alert(err instanceof ApiError ? err.message : 'Erro ao excluir link.');
    }
  }

  const totalLinks = links.length;
  const activeLinks = links.filter((l) => l.ativo).length;
  const totalClicks = links.reduce((sum, l) => sum + l.total_cliques, 0);

  return (
    <Layout>
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex items-center gap-4">
            <span className="p-3 rounded-xl bg-indigo-500/15 text-indigo-400">
              <Link2 className="w-5 h-5" />
            </span>
            <div>
              <p className="text-xs text-slate-400">Total de links</p>
              <p className="text-2xl font-bold">{totalLinks}</p>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex items-center gap-4">
            <span className="p-3 rounded-xl bg-emerald-500/15 text-emerald-400">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <div>
              <p className="text-xs text-slate-400">Links ativos</p>
              <p className="text-2xl font-bold">{activeLinks}</p>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex items-center gap-4">
            <span className="p-3 rounded-xl bg-amber-500/15 text-amber-400">
              <MousePointerClick className="w-5 h-5" />
            </span>
            <div>
              <p className="text-xs text-slate-400">Total de cliques</p>
              <p className="text-2xl font-bold">{totalClicks}</p>
            </div>
          </div>
        </div>

        <LinkForm onCreated={(newLink) => setLinks((prev) => [newLink, ...prev])} />

        {error && (
          <div className="bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-xl p-4 text-sm">
            {error}
          </div>
        )}

        {loading ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-10 text-center text-slate-400">
            Carregando links...
          </div>
        ) : (
          <LinkTable
            links={links}
            onToggleActive={handleToggleActive}
            onEdit={setEditingLink}
            onDelete={handleDelete}
            onShowQr={setQrLink}
          />
        )}
      </div>

      <QrModal link={qrLink} onClose={() => setQrLink(null)} />
      <EditLinkModal
        link={editingLink}
        onClose={() => setEditingLink(null)}
        onUpdated={(updated) =>
          setLinks((prev) => prev.map((item) => (item.id === updated.id ? updated : item)))
        }
      />
    </Layout>
  );
}

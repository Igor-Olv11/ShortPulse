import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  Check,
  Copy,
  ExternalLink,
  Pencil,
  Power,
  QrCode,
  Trash2
} from 'lucide-react';
import { ShortLink } from '../types/api';

interface LinkTableProps {
  links: ShortLink[];
  onToggleActive: (link: ShortLink) => void;
  onEdit: (link: ShortLink) => void;
  onDelete: (link: ShortLink) => void;
  onShowQr: (link: ShortLink) => void;
}

export function LinkTable({
  links,
  onToggleActive,
  onEdit,
  onDelete,
  onShowQr
}: LinkTableProps) {
  const [copiedId, setCopiedId] = useState<number | null>(null);

  async function handleCopy(link: ShortLink) {
    await navigator.clipboard.writeText(link.short_url);
    setCopiedId(link.id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  if (links.length === 0) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-10 text-center text-slate-400">
        Nenhum link encurtado ainda. Crie seu primeiro link acima!
      </div>
    );
  }

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-800 text-xs uppercase text-slate-400 bg-slate-900/60">
              <th className="py-3.5 px-4">Link curto</th>
              <th className="py-3.5 px-4">Destino</th>
              <th className="py-3.5 px-4">Cliques</th>
              <th className="py-3.5 px-4">Status</th>
              <th className="py-3.5 px-4 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80 text-sm">
            {links.map((link) => (
              <tr key={link.id} className="hover:bg-slate-800/40 transition">
                <td className="py-4 px-4 font-medium">
                  <div className="flex items-center gap-2">
                    <a
                      href={link.short_url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-indigo-400 hover:text-indigo-300 inline-flex items-center gap-1"
                    >
                      /{link.codigo}
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    <button
                      onClick={() => handleCopy(link)}
                      title="Copiar link curto"
                      className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
                    >
                      {copiedId === link.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </td>

                <td className="py-4 px-4 max-w-xs">
                  <p className="truncate text-slate-300" title={link.url_original}>
                    {link.url_original}
                  </p>
                  {link.expira_em && (
                    <span className="text-xs text-amber-400/90">
                      Expira em {new Date(link.expira_em).toLocaleString('pt-BR')}
                    </span>
                  )}
                </td>

                <td className="py-4 px-4 font-semibold text-slate-200">{link.total_cliques}</td>

                <td className="py-4 px-4">
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                      link.ativo
                        ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                        : 'bg-slate-700/40 text-slate-400 border border-slate-700'
                    }`}
                  >
                    {link.ativo ? 'Ativo' : 'Desativado'}
                  </span>
                </td>

                <td className="py-4 px-4">
                  <div className="flex items-center justify-end gap-1.5">
                    <Link
                      to={`/links/${link.id}/stats`}
                      title="Ver analytics"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-500/15 text-indigo-300 hover:bg-indigo-500/25 text-xs font-medium transition"
                    >
                      <BarChart3 className="w-3.5 h-3.5" />
                      Stats
                    </Link>

                    <button
                      onClick={() => onShowQr(link)}
                      title="QR Code"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                    >
                      <QrCode className="w-4 h-4" />
                    </button>

                    <button
                      onClick={() => onEdit(link)}
                      title="Editar destino"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>

                    <button
                      onClick={() => onToggleActive(link)}
                      title={link.ativo ? 'Desativar link' : 'Ativar link'}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-amber-300 hover:bg-slate-800"
                    >
                      <Power className="w-4 h-4" />
                    </button>

                    <button
                      onClick={() => onDelete(link)}
                      title="Excluir link"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

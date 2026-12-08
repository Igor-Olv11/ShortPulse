import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { ArrowLeft, Globe, Laptop, MousePointerClick, Share2 } from 'lucide-react';
import { api, ApiError } from '../services/api';
import { BreakdownItem, LinkStatsResponse } from '../types/api';
import { Layout } from '../components/Layout';

function BreakdownCard({
  title,
  items,
  icon
}: {
  title: string;
  items: BreakdownItem[];
  icon: React.ReactNode;
}) {
  const max = items[0]?.cliques || 1;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
      <div className="flex items-center gap-2 mb-4">
        {icon}
        <h3 className="font-semibold text-sm">{title}</h3>
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-slate-500">Sem dados no período selecionado.</p>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div key={item.label}>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300 truncate pr-2">{item.label}</span>
                <span className="font-semibold text-slate-100">{item.cliques}</span>
              </div>
              <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-indigo-500"
                  style={{ width: `${Math.max(8, (item.cliques / max) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function LinkStatsPage() {
  const { id } = useParams<{ id: string }>();
  const linkId = Number(id);

  const today = new Date().toISOString().slice(0, 10);
  const thirtyDaysAgo = new Date(Date.now() - 29 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  const [from, setFrom] = useState(thirtyDaysAgo);
  const [to, setTo] = useState(today);
  const [stats, setStats] = useState<LinkStatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!Number.isFinite(linkId)) return;
    setLoading(true);
    setError(null);
    api
      .getLinkStats(linkId, from, to)
      .then(setStats)
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : 'Erro ao carregar estatísticas.')
      )
      .finally(() => setLoading(false));
  }, [linkId, from, to]);

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white mb-2"
            >
              <ArrowLeft className="w-4 h-4" />
              Voltar aos links
            </Link>
            <h1 className="text-2xl font-bold">
              Analytics {stats ? `/${stats.link.codigo}` : ''}
            </h1>
            {stats && (
              <p className="text-sm text-slate-400 truncate max-w-xl">{stats.link.url_original}</p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-sm text-slate-200"
            />
            <span className="text-slate-500 text-sm">até</span>
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-sm text-slate-200"
            />
          </div>
        </div>

        {error && (
          <div className="bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-xl p-4 text-sm">
            {error}
          </div>
        )}

        {loading || !stats ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-10 text-center text-slate-400">
            Carregando métricas...
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
                <p className="text-xs text-slate-400 flex items-center gap-1.5">
                  <MousePointerClick className="w-4 h-4 text-indigo-400" />
                  Total acumulado
                </p>
                <p className="text-3xl font-bold mt-2">{stats.total_cliques}</p>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
                <p className="text-xs text-slate-400">Cliques no período</p>
                <p className="text-3xl font-bold mt-2">{stats.cliques_periodo}</p>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
                <p className="text-xs text-slate-400">Principal país</p>
                <p className="text-3xl font-bold mt-2">{stats.por_pais[0]?.label ?? '—'}</p>
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
              <h2 className="font-semibold mb-4">Cliques por dia</h2>
              {stats.por_dia.length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">
                  Nenhum clique registrado no período.
                </p>
              ) : (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={stats.por_dia}>
                      <defs>
                        <linearGradient id="clicksGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#6366f1" stopOpacity={0.5} />
                          <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="data" stroke="#94a3b8" fontSize={12} />
                      <YAxis stroke="#94a3b8" fontSize={12} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0f172a',
                          border: '1px solid #334155',
                          borderRadius: '0.75rem'
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="cliques"
                        stroke="#818cf8"
                        strokeWidth={2}
                        fill="url(#clicksGradient)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <BreakdownCard
                title="Por país"
                items={stats.por_pais}
                icon={<Globe className="w-4 h-4 text-emerald-400" />}
              />
              <BreakdownCard
                title="Por origem (Referer)"
                items={stats.por_origem}
                icon={<Share2 className="w-4 h-4 text-amber-400" />}
              />
              <BreakdownCard
                title="Por dispositivo"
                items={stats.por_dispositivo}
                icon={<Laptop className="w-4 h-4 text-sky-400" />}
              />
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
                <h3 className="font-semibold text-sm mb-4">Por navegador</h3>
                {stats.por_navegador.length === 0 ? (
                  <p className="text-xs text-slate-500">Sem dados no período.</p>
                ) : (
                  <div className="h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={stats.por_navegador}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis dataKey="label" stroke="#94a3b8" fontSize={12} />
                        <YAxis stroke="#94a3b8" fontSize={12} allowDecimals={false} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#0f172a',
                            border: '1px solid #334155',
                            borderRadius: '0.75rem'
                          }}
                        />
                        <Bar dataKey="cliques" fill="#6366f1" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </Layout>
  );
}

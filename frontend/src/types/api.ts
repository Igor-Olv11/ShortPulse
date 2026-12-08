export interface User {
  id: number;
  email: string;
  criado_em: string;
}

export interface ShortLink {
  id: number;
  user_id: number;
  codigo: string;
  short_url: string;
  url_original: string;
  ativo: boolean;
  expira_em: string | null;
  criado_em: string;
  total_cliques: number;
}

export interface DailyStatPoint {
  data: string;
  cliques: number;
}

export interface BreakdownItem {
  label: string;
  cliques: number;
}

export interface LinkStatsResponse {
  link: Omit<ShortLink, 'user_id' | 'total_cliques'>;
  periodo: {
    from: string;
    to: string;
  };
  total_cliques: number;
  cliques_periodo: number;
  por_dia: DailyStatPoint[];
  por_pais: BreakdownItem[];
  por_dispositivo: BreakdownItem[];
  por_navegador: BreakdownItem[];
  por_origem: BreakdownItem[];
}

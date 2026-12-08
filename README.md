# ShortPulse — Encurtador de URLs com Analytics

Encurtador de URLs com redirecionamento HTTP `302` de baixa latência, proteção anti-SSRF, cache em Redis e painel completo de analytics em tempo real.

---

## Demo

* **Aplicação local em 1 comando:** `docker compose up --build`
* **Conta Demo pré-carregada (`SEED_DEMO=true`):** `demo@encurtador.dev` / `demo1234` (inclui links e histórico de cliques para visualização imediata do painel).
* **Frontend:** `http://localhost:5173`
* **API / Redirect:** `http://localhost:3000` (Documentação OpenAPI em [docs/openapi.yaml](docs/openapi.yaml))

---

## Funcionalidades

* **Autenticação JWT:** Cadastro e login com senha em hash (`bcryptjs`), rate limiting e isolamento estrito dos dados por usuário.
* **Encurtamento inteligente:** Geração de código curto aleatório em Base62 (7 caracteres) com tratamento de colisão ou alias personalizado (bloqueando rotas reservadas como `api`, `login`, `health`).
* **Validação de segurança (anti-SSRF e anti-loop):** Aceita apenas `http`/`https`, limita tamanho da URL (2048 caracteres), bloqueia `localhost`, IPs privados (`10.x`, `172.16-31.x`, `192.168.x`, `169.254.x`, `::1`) e redirecionamentos para o próprio domínio.
* **Gestão completa de links:** Listagem com total de cliques, edição do destino, ativação/desativação, expiração automática, exclusão e geração de **QR Code**.
* **Analytics em tempo real:** Cliques por dia, país (base local MaxMind GeoLite2 via `geoip-lite`), dispositivo e navegador (`ua-parser-js`) e origem (`referer`), com filtro por período.

---

## Stack

* **Backend:** Node.js, TypeScript, Fastify, Zod, JWT, `bcryptjs`, `geoip-lite`, `ua-parser-js`
* **Banco de Dados:** PostgreSQL 16 (com fallback automático `pg-mem` para execução/testes locais sem Docker)
* **Cache:** Redis 7 via `ioredis` (com fallback LRU em memória)
* **Frontend:** React, TypeScript, Vite, Tailwind CSS, Recharts, `qrcode.react`
* **Qualidade & Infra:** Vitest, ESLint, Autocannon, k6, Docker Compose, GitHub Actions

---

## Arquitetura

Documentação detalhada (escopo, user stories e DER) em [docs/architecture.md](docs/architecture.md).

```mermaid
flowchart LR
    Client[Frontend React + Vite] -->|REST API + JWT| API[Fastify API]
    Visitor[Visitante GET /:codigo] -->|302 + Cache-Control: no-store| API
    API <-->|Hit / Invalidação| Cache[(Redis / LRU Cache)]
    API <-->|CRUD & Stats| DB[(PostgreSQL)]
    API -.->|Fila assíncrona| Queue[ClickQueue: Hash IP + GeoIP + UA]
    Queue -->|INSERT + UPSERT| DB
```

---

## Decisões técnicas e o porquê

1. **HTTP `302` em vez de `301`:** O código `301` é cacheado permanentemente pelos navegadores; acessos repetidos iriam direto ao destino sem passar pelo servidor, quebrando a contagem de cliques. Com `302` + `Cache-Control: no-store`, todo acesso passa pelo backend.
2. **Gravação assíncrona de cliques (`ClickQueue`):** O redirect `302` é respondido primeiro; hashing de IP, lookup GeoIP, parsing de User-Agent e escrita no banco ocorrem em seguida sem penalizar a latência do usuário.
3. **Privacidade por padrão:** O endereço IP nunca é salvo em texto claro. Persistimos apenas `SHA-256(IP_HASH_SALT + ip)`.
4. **Tabela resumo `daily_stats`:** Em vez de executar `COUNT(*)` em milhões de registros da tabela `clicks` a cada abertura do painel, cada clique faz `UPSERT` incremental na tabela `daily_stats` com chave primária composta `(link_id, data)`.
5. **Cache no redirect com invalidação explícita:** `GET /:codigo` consulta primeiro o Redis/LRU; ao editar, desativar ou excluir um link, a chave é invalidada imediatamente.

---

## Como rodar

### Opção 1: Com Docker Compose (recomendado)

```bash
cp .env.example .env
docker compose up --build
```

Acesse:
* Frontend: `http://localhost:5173`
* API Healthcheck: `http://localhost:3000/api/health`

### Opção 2: Localmente sem Docker (Node.js)

Quando `DATABASE_URL` e `REDIS_URL` não são definidos, o backend inicia automaticamente com banco em memória (`pg-mem`) e cache LRU em memória — ideal para testar em segundos.

**Terminal 1 (Backend):**
```bash
cd backend
npm install
npm run dev
```

**Terminal 2 (Frontend):**
```bash
cd frontend
npm install
npm run dev
```

---

## Como testar

### Testes unitários, integração e lint
```bash
cd backend
npm run lint
npm test
```

* **Unitários (`tests/unit`):** Codificação Base62, reserva de aliases, bloqueio anti-SSRF/anti-loop, hash de IP, GeoLite2 e User-Agent.
* **Integração (`tests/integration`):** Registro/login JWT, CRUD de links, isolamento entre usuários, redirecionamento `302`, contabilização assíncrona de cliques e invalidação de cache ao desativar link.

### Teste de carga (Antes vs Depois do Cache)

Com **autocannon** (script integrado que mede `GET /:codigo` sem cache e com cache):
```bash
cd backend
npm run build
npm run load-test
```

Com **k6**:
```bash
k6 run backend/load-tests/k6-redirect.js
```

---

## Próximos passos

* Proteção opcional por senha no link encurtado.
* Fila distribuída com BullMQ + Redis para persistência de cliques em múltiplas réplicas.
* Suporte a domínio personalizado por usuário (`custom domains`).
* Chaves de API (`API Keys`) para encurtamento programático.

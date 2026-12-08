# Arquitetura e Especificação — ShortPulse (Encurtador de URLs com Analytics)

## 1. Escopo (5 linhas)
1. **Problema:** Links longos dificultam compartilhamento e não oferecem visibilidade sobre quem, quando e de onde os usuários acessam o conteúdo.
2. **Público:** Criadores de conteúdo, equipes de marketing e desenvolvedores que precisam gerenciar URLs curtas com métricas confiáveis.
3. **MVP:** Cadastro/login JWT, criação de links com alias e expiração opcionais, redirecionamento `GET /:codigo` (HTTP 302), CRUD completo dos próprios links e painel de analytics (cliques por dia, país, dispositivo, navegador e origem).
4. **Segurança & Privacidade:** Validação anti-SSRF/anti-loop nas URLs, reserva de rotas do sistema, hash irreversível de IP com salt e isolamento estrito por usuário.
5. **Extras incluídos:** Cache em Redis (com fallback LRU em memória), rate limiting, geração de QR Code no painel e testes de carga (k6 e autocannon).

---

## 2. User Stories e Critérios de Aceite

- **US01 — Autenticação:** Como usuário, quero me cadastrar e fazer login para gerenciar apenas os meus links.
  - *Aceite:* Senha armazenada com bcrypt; e-mail duplicado retorna `409`; token JWT exigido nas rotas `/api/links*`.
- **US02 — Encurtamento de URL:** Como usuário, quero encurtar uma URL longa com alias opcional e expiração para compartilhar facilmente.
  - *Aceite:* Aceita apenas `http`/`https`, bloqueia `localhost`/IPs privados/próprio domínio (`400`), rejeita aliases reservados (`api`, `login`, `health`) e duplicados (`409`).
- **US03 — Redirecionamento rápido:** Como visitante, quero acessar `/:codigo` e ser redirecionado imediatamente para o destino.
  - *Aceite:* Retorna HTTP `302` com `Cache-Control: no-store` e grava o clique assincronamente sem bloquear a resposta; links inativos ou expirados retornam `410`.
- **US04 — Painel de Analytics:** Como dono do link, quero visualizar cliques por dia, país, dispositivo, navegador e origem com filtro de datas.
  - *Aceite:* Usuário B não consegue consultar métricas do Usuário A (`404`); série diária consultada na tabela agregada `daily_stats`.

---

## 3. Modelo Entidade-Relacionamento (DER)

```mermaid
erDiagram
    USERS ||--o{ LINKS : possui
    LINKS ||--o{ CLICKS : registra
    LINKS ||--o{ DAILY_STATS : agrega

    USERS {
        serial id PK
        varchar email UK
        varchar senha_hash
        timestamptz criado_em
    }

    LINKS {
        serial id PK
        int user_id FK
        varchar codigo UK
        text url_original
        boolean ativo
        timestamptz expira_em
        timestamptz criado_em
    }

    CLICKS {
        serial id PK
        int link_id FK
        timestamptz ocorrido_em
        varchar ip_hash
        varchar pais
        varchar dispositivo
        varchar navegador
        varchar referer
    }

    DAILY_STATS {
        int link_id PK,FK
        date data PK
        int cliques
    }
```

---

## 4. Fluxo de Redirecionamento e Decisões Técnicas

```mermaid
flowchart LR
    U[Visitante GET /:codigo] --> R{Cache Redis/LRU?}
    R -- Hit --> V[Valida ativo e expiração]
    R -- Miss --> DB[(PostgreSQL)] --> W[Popula Cache] --> V
    V -- OK --> RES[Responde HTTP 302 Location]
    V -- Inativo/Expirado --> GONE[Responde HTTP 410]
    RES -. Assíncrono .-> Q[ClickQueue: Hash IP + GeoLite2 + UA-Parser]
    Q --> C[(Tabela clicks)]
    Q --> D[(Tabela daily_stats)]
```

* **Por que `302` em vez de `301`?** O status `301` (Moved Permanently) é cacheado agressivamente pelos navegadores; acessos subsequentes não passam pelo servidor e inviabilizam o analytics. O `302` com `Cache-Control: no-store` garante que todo clique seja contabilizado.
* **Por que gravar cliques assincronamente?** O visitante precisa de redirecionamento instantâneo. A fila `ClickQueue` agenda o processamento de hash de IP, lookup GeoIP, parsing de User-Agent e escrita no PostgreSQL após responder a requisição HTTP.
* **Por que `daily_stats` com chave composta `(link_id, data)`?** Evita `COUNT(*)` em milhões de linhas de `clicks` toda vez que o usuário abre o dashboard ou lista seus links.
* **Privacidade:** O IP bruto nunca é persistido; apenas `SHA-256(IP_HASH_SALT + ip)`.

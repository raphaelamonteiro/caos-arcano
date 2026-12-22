# AGENTS.md — caos-arcano

Diretrizes de arquitetura, regras de negócio, design e segurança para agentes de código atuando neste repositório.

## 1. Visão Geral do Projeto

- **Nome:** `caos-arcano`
- **Propósito:** Aplicação web de apoio para uma mesa real de **D&D 5e (Nível 3)** com 4 jogadores iniciais (Meio-Elfo Mago Necromante, Draconato/Meio-Fada Feiticeira, Sátiro Bardo, Meio-Fada/Meio-Demônio) e 1 Mestra (`role = 'dm'`).
- **Idioma:** Todo texto visível na interface, mensagens de erro e comentários novos devem ser escritos em **português do Brasil (pt-BR)**.

## 2. Stack Tecnológica

- **Framework:** Next.js (App Router) + TypeScript
- **Estilização:** Tailwind CSS com tokens semânticos em `src/app/globals.css`
- **Banco de Dados / Auth / Storage:** Supabase (PostgreSQL + Auth + Storage + RLS)
- **Deploy:** Vercel

## 3. Variáveis de Ambiente

Nunca renomeie ou substitua as chaves existentes em `.env.local`:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

Nunca exponha `service_role` no cliente. Toda operação sensível deve respeitar o **Row Level Security (RLS)** do PostgreSQL.

## 4. Estrutura de Rotas e Arquivos

- `src/lib/supabase.ts` — Instância única do cliente Supabase
- `src/lib/dnd.ts` — Funções puras de D&D 5e (`calcModifier`, `formatModifier`, `splitCurrency`)
- `src/app/page.tsx` — Capa / Tela inicial
- `src/app/login/page.tsx` — Login com e-mail e senha via Supabase Auth (referência visual do site)
- `src/app/portal/page.tsx` — Painel principal (Ficha privada para `player`; Gestão de personagens, upload de handouts e registro de sessões para `dm`)
- `src/app/taverna/page.tsx` — Cardápio digital da taverna **Âncora Torta** (usa paleta `taverna-*` mantendo a atmosfera dark)
- `src/app/documentos/page.tsx` — Cartas escaneadas / handouts liberados (`is_unlocked = true`)
- `src/app/sessoes/page.tsx` — Diário de sessões (`dm_notes` visível apenas para `dm`)

## 5. Regras de Negócio Inegociáveis

1. **Sistema Monetário (D&D 5e):**
   - `1 PO = 10 PP`.
   - O banco armazena todo o saldo e preços **exclusivamente em peças de prata (`int`)** nas colunas `characters.wallet_pp` e `tavern_menu.price_pp`.
   - Na UI, converta para exibição usando `splitCurrency(walletPp)` (`PO = Math.floor(pp / 10)`, `PP = pp % 10`).
2. **Compras na Taverna:**
   - Nunca desconte `wallet_pp` diretamente do cliente via `.update()`.
   - Use sempre a RPC segura: `supabase.rpc('buy_tavern_item', { p_item_id })`.
3. **Permissões, Grants e RLS (Supabase):**
   - Com a opção automática desativada no Supabase, novas tabelas/views/funções em `public` exigem `GRANT` explícito para `authenticated` (evitando erro `42501`).
   - Jogadores (`role = 'player'`) só podem ler/editar o próprio personagem (`owner_id = auth.uid()`).
   - Informações públicas do grupo devem ser lidas exclusivamente da view `public.party_public`.
   - Apenas usuários com `role = 'dm'` podem gerenciar `tavern_menu`, `sessions_log` e `handouts` (incluindo upload no bucket `documents`).
4. **Painel da Mestra (`role = 'dm'`):**
   - No `/portal`, a Mestra deve ter acesso simples e direto a:
     - Lista e edição rápida de **todos os personagens** (PV, CA, saldo `wallet_pp`, atributos e notas).
     - **Upload de arquivos/handouts** no Storage (`documents`) com botão para liberar/ocultar (`is_unlocked`).
     - **Registro e edição de sessões** (`sessions_log`).

## 6. Design System, Estética & Responsividade (Mobile-First)

- **Prioridade Mobile e Simplicidade:** Os jogadores acessarão principalmente pelo celular durante a sessão. Todo layout deve ser **mobile-first**, limpo e fácil de mexer (`px-4`, `w-full`, grids empilhados em telas pequenas evoluindo com `sm:`, `md:`, `lg:`).
- **Estética Unificada (igual ao `/login`):** Todo o site deve seguir a atmosfera dark/roxo e preto do `/login`: fundo `bg-arcano-obsidian`, glows difusos sutis (`bg-arcano-mystic/25` e `bg-arcano-forest/35`), cards `bg-arcano-void/90` com borda `border-arcano-mystic/60` e cantoneiras `border-arcano-gold/60`.
- **Paletas Semânticas (não usar cores genéricas hardcoded quando houver token):**
  - Site geral: `arcano-void`, `arcano-obsidian`, `arcano-forest`, `arcano-mystic`, `arcano-moss`, `arcano-parchment`, `arcano-cream`, `arcano-gold`, `arcano-bark`.
  - Taverna (`/taverna` — Âncora Torta): `taverna-abyss`, `taverna-slate`, `taverna-seafoam`, `taverna-linen`, `taverna-sand`, `taverna-lantern`.
- **Usabilidade:** Botões e áreas clicáveis com altura confortável para toque (`min-h-[44px]`), contraste alto, navegação simples entre rotas e inputs com `font-size >= 16px` no mobile.

## 7. Escopo e Estilo de Código

- Mantenha o código simples, legível e modular (MVP enxuto).
- Prefira Server Components quando não houver estado/evento; use `"use client"` apenas onde necessário.
- Evite adicionar bibliotecas pesadas sem necessidade clara.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

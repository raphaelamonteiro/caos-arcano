# AGENTS.md — caos-arcano

Diretrizes de arquitetura, regras de negócio, design e segurança para agentes de código atuando neste repositório.

## 1. Visão Geral do Projeto
- **Nome:** `caos-arcano`
- **Propósito:** Aplicação web de apoio para uma mesa real de **D&D 5e (Nível 3)** com 3 jogadores iniciais (Meio-Elfo Mago Necromante, Draconato/Meio-Fada Feiticeira, Sátiro Bardo) e 1 Mestra (`role = 'dm'`).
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
- `src/app/login/page.tsx` — Login com e-mail e senha via Supabase Auth
- `src/app/portal/page.tsx` — Ficha individual do personagem logado (privada)
- `src/app/taverna/page.tsx` — Cardápio digital da taverna **Âncora Torta** (usa paleta `taverna-*`)
- `src/app/documentos/page.tsx` — Cartas escaneadas / handouts liberados (`is_unlocked = true`)
- `src/app/sessoes/page.tsx` — Diário de sessões (notas da DM ocultas para jogadores)

## 5. Regras de Negócio Inegociáveis
1. **Sistema Monetário (D&D 5e):**
   - `1 PO = 10 PP`.
   - O banco armazena todo o saldo e preços **exclusivamente em peças de prata (`int`)** nas colunas `characters.wallet_pp` e `tavern_menu.price_pp`.
   - Na UI, converta para exibição usando `splitCurrency(walletPp)` (`PO = Math.floor(pp / 10)`, `PP = pp % 10`).
2. **Compras na Taverna:**
   - Nunca desconte `wallet_pp` diretamente do cliente via `.update()`.
   - Use sempre a RPC segura: `supabase.rpc('buy_tavern_item', { p_item_id })`.
3. **Privacidade e RLS:**
   - Jogadores (`role = 'player'`) só podem ler/editar o próprio personagem (`owner_id = auth.uid()`).
   - Informações públicas do grupo devem ser lidas exclusivamente da view `public.party_public`.
   - Apenas usuários com `role = 'dm'` podem gerenciar `tavern_menu`, `sessions_log` e `handouts`.

## 6. Design System & Responsividade (Mobile-First)
- **Prioridade Mobile:** Os jogadores acessarão principalmente pelo celular durante a sessão. Todo layout deve ser desenhado **mobile-first** (`px-4`, `w-full`, grids empilhados em telas pequenas evoluindo com `sm:`, `md:`, `lg:`).
- **Paletas Semânticas (não usar cores genéricas hardcoded quando houver token):**
  - Site geral: `arcano-void`, `arcano-obsidian`, `arcano-forest`, `arcano-mystic`, `arcano-moss`, `arcano-parchment`, `arcano-cream`, `arcano-gold`, `arcano-bark`.
  - Taverna (`/taverna` — Âncora Torta): `taverna-abyss`, `taverna-slate`, `taverna-seafoam`, `taverna-linen`, `taverna-sand`, `taverna-lantern`.
- **Usabilidade:** Botões e áreas clicáveis com altura confortável para toque (`min-h-[44px]`), contraste alto e inputs com `font-size >= 16px` no mobile.

## 7. Escopo e Estilo de Código
- Mantenha o código simples, legível e modular (MVP enxuto).
- Prefira Server Components quando não houver estado/evento; use `"use client"` apenas onde necessário.
- Evite adicionar bibliotecas pesadas sem necessidade clara.
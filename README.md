# ⚔️ Caos Arcano

Aplicação web *mobile-first* desenvolvida para apoiar uma mesa real de **D&D 5e**, reunindo em um só lugar o **portal individual de cada jogador**, um **escudo digital para a Mestra**, **taverna/loja interativa com efeitos temporários**, **handouts secretos**, **registro de NPCs** e **diário de sessões com fotos** — tudo com autenticação, Storage e controle de acesso a nível de linha (**RLS**) no PostgreSQL.

> **Status:** Em produção para a Sessão 0/1 🚀  
> **Deploy:** https://caos-arcano.vercel.app

## ✨ Funcionalidades

- **Portais Individuais com Login:** Cada jogador acessa apenas a própria ficha com autenticação individual via Supabase Auth.
- **Privacidade & Visão do Grupo:** Dados sensíveis (anotações privadas, saldo em PO/PP, inventário) ficam restritos ao dono e à Mestra via *Row Level Security (RLS)*; o grupo visualiza a *view* pública (`party_public`) com avatar, classe, subclasse e status.
- **Atributos D&D 5e & Conjunto Padrão:** Edição livre ou distribuição guiada pelo **Conjunto Padrão (`15, 14, 13, 12, 10, 8`)** com bloqueio de valores repetidos e cálculo em tempo real dos modificadores.
- **Upload & Recorte de Avatar (`1:1`):** Modal nativo em `<canvas>` (com zoom e arrastar/toque) para enquadrar a foto do personagem ou NPC antes de enviar ao Supabase Storage.
- **Mochila, Peso & Venda de Itens:** Controle de carga (`FOR × 7,5 kg`) com alerta de sobrecarga, cadastro de itens próprios pelos jogadores e opção de venda com atualização automática do saldo na carteira.
- **Taverna Interativa & Efeitos Ativos:** Cardápio/loja gerenciado pela Mestra com compras server-side via RPC (`buy_tavern_item`), além de consumo de itens com cura fixa ou bônus temporários em atributos que expiram automaticamente.
- **Documentos & Handouts Secretos:** Arquivos e pistas que podem ser liberados para todo o grupo ou entregues **privadamente para um personagem específico**, com modo leitura em tela cheia e botão para ocultar a tela na mesa.
- **NPCs da Campanha:** Lista pública com foto, título, características e descrição liberada pela Mestra (mantendo `dm_notes` ocultas para jogadores).
- **Diário de Sessões:** Registro enxuto com resumo, pontos importantes (`highlights`), upload opcional de fotos da mesa e anotações secretas da Mestra.

## 🛠️ Tecnologias

- **Front-end:** Next.js (App Router + Turbopack), React, TypeScript, Tailwind CSS, Lucide Icons
- **Back-end / Banco de Dados:** Supabase (PostgreSQL + Auth + Storage + RLS + RPC `SECURITY DEFINER`)
- **Deploy:** Vercel

## 🔐 Arquitetura de Segurança

A aplicação utiliza políticas de **RLS (Row Level Security)** no PostgreSQL:
- Usuários comuns (`role = 'player'`) só podem ler e editar o próprio registro na tabela `characters`.
- Compras na taverna são executadas via função RPC (`buy_tavern_item`) validando o saldo diretamente no banco.
- A Mestra (`role = 'dm'`) possui permissão administrativa sobre fichas, NPCs, cardápio da taverna, documentos e diário de sessões.
- Documentos (`handouts`) particulares só ficam visíveis para a Mestra e para o personagem destinatário (`target_character_id`).
- A view `party_public` expõe exclusivamente informações não sensíveis para os demais membros da mesa.

## 🚀 Como rodar localmente

```bash
# Clone o repositório
git clone https://github.com/raphaelamonteiro/caos-arcano.git
cd caos-arcano

# Instale as dependências
npm install

# Configure as variáveis de ambiente (.env.local)
NEXT_PUBLIC_SUPABASE_URL=sua_url_do_supabase
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sua_chave_publica_do_supabase

# Inicie o servidor de desenvolvimento
npm run dev
```

## 📄 Licença

Este projeto está sob a licença **MIT** — veja o arquivo [LICENSE](https://www.google.com/search?q=LICENSE) para mais detalhes.

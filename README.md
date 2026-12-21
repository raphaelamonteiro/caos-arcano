# 🎲 caos-arcano

Aplicação web desenvolvida para apoiar uma mesa real de **D&D 5e**, reunindo em um só lugar o **portal individual de cada jogador**, um **escudo digital para a Mestra**, **cardápio interativo da taverna** e **registro de sessões** — tudo com autenticação e controle de acesso a nível de linha (**RLS**) no PostgreSQL.

> **Status:** Em desenvolvimento para a Sessão 0/1 🚀  
> **Deploy:** `[adicione o link da Vercel / GitHub Pages aqui]`

## ✨ Funcionalidades

- **Portais Individuais com Login:** Cada jogador acessa apenas a própria ficha com senha individual.
- **Privacidade & Visão do Grupo:** Dados sensíveis (anotações privadas, saldo de PO, inventário) ficam restritos ao dono e à Mestra via *Row Level Security (RLS)*; o grupo vê apenas uma *view* pública (`party_public`) com avatar, classe e status (*Saudável / Machucado / Caído*).
- **Calculadora de Atributos D&D 5e:** Cálculo automático de modificadores, CA base, Iniciativa, CD de Magia e Bônus de Ataque Mágico.
- **Gestão de Magias & Recursos:** Controle rápido de PV, espaços de magia (slots) e inventário/poções.
- **Cardápio Digital da Taverna:** Itens, bebidas, comidas e poções com preços em PO gerenciados pela Mestra.
- **Diário de Sessões:** Histórico dos acontecimentos da campanha com notas separadas para a Mestra.

## 🛠️ Tecnologias

- **Front-end:** React, TypeScript, Vite *(ajuste se usar JS puro)*
- **Back-end / Banco de Dados:** Supabase (PostgreSQL + Auth + RLS)
- **Deploy:** Vercel / GitHub Pages

## 🔐 Arquitetura de Segurança

A aplicação utiliza políticas de **RLS (Row Level Security)** no PostgreSQL:
- Usuários comuns (`role = 'player'`) só podem ler e editar o próprio registro na tabela `characters`.
- A Mestra (`role = 'dm'`) possui permissão administrativa sobre fichas, cardápio da taverna e diário de sessões.
- A view `party_public` expõe exclusivamente informações não sensíveis para os demais membros da mesa.

## 🚀 Como rodar localmente

```bash
# Clone o repositório
git clone [https://github.com/SEU-USUARIO/caos-arcano.git](https://github.com/raphaelamonteiro/caos-arcano.git)
cd caos-arcano

# Instale as dependências
npm install

# Configure as variáveis de ambiente (.env)
VITE_SUPABASE_URL=sua_url_do_supabase
VITE_SUPABASE_ANON_KEY=sua_chave_anon_do_supabase

# Inicie o servidor de desenvolvimento
npm run dev

```

## 📄 Licença

Este projeto está sob a licença **MIT** — veja o arquivo [LICENSE](LICENSE) para mais detalhes.

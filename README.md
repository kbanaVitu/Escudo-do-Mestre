# 🛡️ Escudo do Mestre

Web App **100% local-first e offline (PWA)** desenvolvido para Mestres de RPG organizarem múltiplas campanhas de qualquer sistema (**D&D 5.5, Pathfinder 2e, Tormenta20, Homebrew**, etc.), sem necessidade de login, servidor ou banco de dados externo.

Todos os dados, imagens e livros em PDF ficam salvos exclusivamente no navegador do usuário via **IndexedDB**.

---

## ✨ Funcionalidades

- **Múltiplas Campanhas:** Crie e alterne entre diferentes campanhas, cada uma com capa, sistema e paleta de cores própria em tema escuro.
- **Painel Geral da Campanha:**
  - **Personagens (PJs):** Retrato, ficha resumida, links externos, lore, planos do mestre e bloco extra personalizável (ex: Bastiões).
  - **NPCs & Vilões:** Filtros por categoria (Aliado, Vilão, Neutro, Outro), motivação, trejeitos/voz, relação com o grupo e segredos.
  - **Rastreadores Personalizáveis:** Acompanhe colecionáveis, facções, segredos ou objetivos com barra de progresso automática.
  - **Mundo & Base:** Notas livres para base do grupo, facções, locais recorrentes e ganchos.
- **Capítulos / Arcos (Drill-Down):**
  - **Missões e Cenas:** Cards ordenáveis com checklist, falas prontas em destaque, pistas, desfechos e autosave.
  - **Locais e Mapas:** Galeria visual com visualização em tela cheia e zoom (lightbox).
  - **Encontros & Combates:** Dificuldade, inimigos, notas de regras, CDs e tesouros.
  - **Diário das Sessões:** Registro cronológico do que ocorreu e consequências futuras.
- **Grimório (Biblioteca Global de PDFs):**
  - Importe livros de regras, aventuras e bestiários em PDF (salvos localmente como `Blob`).
  - **Leitor em Tela Dividida:** Consulte o PDF ao lado das suas anotações sem sair da tela atual.
  - **Atalhos de Página:** Vincule páginas específicas de qualquer livro diretamente nas Missões e Encontros.
- **Produtividade na Mesa:**
  - Gaveta flutuante de **Notas Rápidas** acessível em qualquer tela.
  - **Busca Global** (`Ctrl+K` / `Cmd+K`) em tempo real.
  - **Backup Completo:** Exportação e importação em `.json` (com opção de mesclar ou substituir).
- **Instalável (PWA):** Pode ser instalado direto na Área de Trabalho (Chrome/Edge) ou celular para abrir como aplicativo nativo e rodar offline.

---

## 🛠️ Stack Tecnológica

- **Frontend:** React 19 + TypeScript + Vite
- **Estilização:** Tailwind CSS v4 + Lucide React
- **Banco Local:** Dexie.js (`IndexedDB`) + `dexie-react-hooks`
- **Leitor de PDF Offline:** `pdfjs-dist` (worker empacotado localmente)
- **PWA:** `vite-plugin-pwa`

---

## 🚀 Como rodar localmente

Pré-requisitos: **Node.js 20+** e **npm**.

```bash
# 1. Clone o repositório
git clone [https://github.com/SEU-USUARIO/escudo-do-mestre.git](https://github.com/SEU-USUARIO/escudo-do-mestre.git)
cd escudo-do-mestre

# 2. Instale as dependências
npm install

# 3. Rode em modo de desenvolvimento
npm run dev

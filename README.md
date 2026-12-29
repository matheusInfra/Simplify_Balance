# Simplify Balance

Aplicativo web **mobile-first / PWA** orientado a **Sessões de Inventário**, rápido, visual limpo e sem burocracia de ERP.

## Funcionalidades

- **Meus Inventários (`/`)**: sessões separadas em **Em Andamento** e **Finalizados**, com KPIs de SKUs, unidades, custo acumulado e ação rápida **Duplicar** (gera nova contagem zerada com os mesmos produtos).
- **Área de Contagem (`/inventories/[id]`)**:
  - **Omnibox única** (EAN, código interno `INT-XXXX` ou Nome) + **Modo Leitor Externo (USB/Bluetooth)** com trava de foco automático.
  - **Scanner Inteligente** por câmera (`html5-qrcode`) com **Modo Contínuo (`+1` + Toast "Desfazer" por 5s)** ou **Modo Quantidade**, bip Web Audio API, vibração e flash visual verde.
  - **Painel recolhível de Resumo por Categoria** e valor total acumulado em tempo real.
  - **Cadastro Rápido na Hora**: produto não encontrado abre mini-formulário com Nome, Categoria, Custo/Venda opcionais (com margem estimada em tempo real) e Quantidade.
  - **Snapshot de Preços**: `unitCost` e `unitSale` são gravados no momento da contagem para preservar o valor histórico de balanços finalizados.
  - **Trava de Segurança, Reabertura e Exportação CSV**: sessões `CLOSED` ficam somente leitura, podem ser reabertas mediante confirmação e exportam `.csv` completo (`Codigo Interno`, `EAN`, `Produto`, `Categoria`, `Quantidade`, `Valor Custo Unit.`, `Valor Venda Unit.`, `Total Custo`, `Total Venda`).
- **Dashboard (`/dashboard`)**: KPIs de SKUs/Unidades, Patrimônio a Custo, Potencial de Venda + Lucro Bruto Estimado, distribuição proporcional por categoria, histórico cronológico **Antes e Depois** e comparador lado a lado entre dois balanços.
- **Catálogo Base (`/catalog`)**: abas **Produtos** (com preços e geração automática de `INT-XXXX` sem EAN), **Categorias** e **Importação em Massa via CSV** com modelo pronto para download.

## Como rodar localmente

```bash
npm install
npx prisma migrate dev
npm run db:seed
npm run dev
```

Acesse [http://localhost:3000](http://localhost:3000).

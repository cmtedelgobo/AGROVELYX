# AGROVELYX 3.0.3 — Contratos de grãos

## Onde fica
Fábrica de Ração › Movimentações da Fábrica › **Contratos de grãos**, com três abas: **Contratos**, **Notas e conferência** e **Financeiro**.

## O que faz
1. **Contratos**: número, fornecedor, produto, quantidade (sacas de 60 kg, toneladas ou kg), preço (R$/saca, R$/t ou R$/kg), período de entrega, frete (CIF, FOB ou terceiro, com R$/t quando a granja paga), se o pagamento é pelo peso da nota ou pelo peso da balança, e tolerância de quebra (padrão 0,5%).
   A lista mostra o que foi contratado, entregue pela NF, recebido na balança, a quebra e o saldo a entregar.
2. **Inserir XML da nota** (vários de uma vez):
   - o fornecedor é encontrado pelo CNPJ. Se não estiver cadastrado, aparece o botão para cadastrar, já preenchido com os dados da nota;
   - o contrato é escolhido sozinho quando o fornecedor tem só um contrato aberto, ou quando a nota cita o número do contrato;
   - a mesma nota (chave de 44 dígitos) não entra duas vezes.
3. **Conferência de itens** (abre logo depois do XML):
   - itens da nota com a conversão para kg (KG, toneladas, sacas de 60 kg; dá para corrigir);
   - **ticket da balança: código e peso são obrigatórios** (peso líquido, ou bruto e tara);
   - diferença em kg e %, com o valor da quebra. Fica em vermelho se passar da tolerância ou se o peso recebido for MAIOR que o da nota;
   - frete: quem paga (vem do XML), transportadora, frete na NF, frete pago pela granja (calculado pelo R$/t do contrato) e o CT-e;
   - valor sem frete, valor com frete, valor a pagar ao fornecedor (pela nota ou pelo peso recebido) e os vencimentos que vêm da nota.
   Cada nota pode ser aberta de novo em **Ver / editar**, e dá para baixar o XML original.
4. **Financeiro** (editável): adiantamentos e pagamentos por fornecedor e por nota.
   - Adiantamento sem nota fica como crédito do fornecedor e já desconta do "falta pagar" dele.
   - **Abater adiantamento** usa esse crédito numa nota, sem contar como pagamento novo no caixa.
   - Mostra por fornecedor e por nota: valor das notas, pago, adiantamentos a abater e o que falta pagar. As notas aparecem como Pago, Parcial, Em aberto ou Vencido.
5. **Exportar, auditar e compartilhar**
   - Cada aba exporta em **PDF, Excel e CSV**: contratos, relatório de notas (peso declarado, peso recebido, diferença, valor sem e com frete, responsável pelo frete, transportadora, itens) e o informativo financeiro (por fornecedor, por nota e lançamentos).
   - Cada contrato, nota e pagamento tem **Histórico**: quem criou, quem alterou, quando e o que mudou (de → para), além da Auditoria geral do sistema. Nada é apagado: o que for cancelado pede o motivo e continua no histórico.
   - **Compartilhar** em cada item e em cada relatório: ficha em PDF pelo menu do celular (WhatsApp, e-mail, Drive), resumo em texto pelo WhatsApp, copiar resumo ou baixar o PDF.
6. Versão 3.0.3 no rodapé; cache do app renovado (agrovelyx-v303).

## Como subir
1. No GitHub (cmtedelgobo/AGROVELYX), envie as pastas `public/` e `src/` do pacote por cima das atuais e faça o commit.
   Arquivos: `public/contratos.js` (novo), `public/index.html`, `public/rh/index.html`, `public/sw.js`, `public/v24.js`.
2. **Não precisa rodar SQL** e **não mexa no `wrangler.jsonc`**.
3. Espere o deploy do Cloudflare ficar `Ready` e aperte Ctrl+Shift+R (no celular, feche e abra o app).

## Conferir depois de subir
- Rodapé mostra "Versão 3.0.3".
- Fábrica de Ração › Movimentações da Fábrica › Contratos de grãos.
- Cadastre um contrato, insira o XML de uma nota real, informe o ticket e salve. Depois abra Financeiro, lance um adiantamento e exporte os relatórios.

## Observações
- **Não dá entrada no estoque da fábrica.** Para o estoque continue usando "Entrada de NF-e (XML)". As duas telas aceitam o mesmo XML sem conflito.
- O Excel sai em **.xlsx** (abre normal no Excel). O .xlsm é o formato com macros, e esses relatórios não têm macro.
- Usuário que não é administrador precisa de permissão nos módulos "Contratos de grãos", "Notas de contrato" e "Pagamentos de contrato".
- Testado num navegador com dados de exemplo (contrato, NF-e de milho, ticket, adiantamento e exportações), não com notas reais nem no Cloudflare.

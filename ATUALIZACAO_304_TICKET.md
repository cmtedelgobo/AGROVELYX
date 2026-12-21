# AGROVELYX 3.0.4 — Ticket da balança em destaque

## O que mudou (Contratos de grãos)
1. Na **Conferência de itens**, o ticket da balança agora é o **primeiro quadro** da tela (amarelo, logo abaixo dos dados da nota):
   - **Código do ticket** (obrigatório)
   - **Peso aferido na balança da granja (kg)** (obrigatório)
   - ao lado, o peso declarado na nota para comparar.
   Bruto, tara, data, placa e motorista ficam em "Detalhes da pesagem (opcional)". Se preencher bruto e tara e deixar o peso vazio, o sistema calcula.
2. Na aba **Notas e conferência**, cada nota tem o botão **Informar ticket** (ou **Alterar ticket**) na coluna "Recebido". Ele abre uma janela só com código, peso e data, e mostra a diferença na hora. A alteração fica no Histórico da nota.
3. Versão 3.0.4; cache do app renovado (agrovelyx-v304).

## Como subir
Envie a pasta `public/` por cima da atual e faça o commit. Arquivos: `public/contratos.js`, `public/index.html`, `public/rh/index.html`, `public/sw.js`, `public/v24.js`.
Não precisa de SQL. Depois do deploy, Ctrl+Shift+R (no celular, feche e abra o app). O rodapé deve mostrar "Versão 3.0.4".

# AGROVELYX 3.2

Pacote completo: parte da versão publicada (3.0.3.4) e junta o que estava guardado.

## Corrige
- **Contratos de grãos** (Fábrica de Ração) e **Importar certificados antigos** (/RH) voltaram a carregar.
  O envio da 3.0.2 tinha tirado esses dois arquivos das páginas.

## Novo
1. **Outras receitas: transporte, frete, ticket e peso** (igual às compras da fábrica)
   - Campos novos: Transportador, Placa, Modalidade do frete, Valor do frete, Nº do ticket, Peso da nota,
     Peso na balança e Diferença.
   - Pelo **XML**: transportador, placa, modalidade, frete e peso (pesoL do volume, ou itens em kg/t) vêm sozinhos.
     Na conferência dá para digitar o ticket e o peso da balança antes de lançar.
   - Pelo **PDF (OCR)**: a tabela de notas de venda agora tem as colunas de transportador/placa/frete e ticket,
     e tudo vai para a receita.
   - Quadro **"Notas de venda"** no topo de Outras receitas: nota, comprador, valor, transporte, ticket,
     peso da nota → balança e diferença (vermelho quando chega menos), com **Informar ticket / Editar ticket**.
   - O Exportar Excel de Outras receitas leva todas essas colunas.
2. **Outras receitas**: vários XML de uma vez, .zip com as notas, ou arrastar para o quadro.
   As contas a receber continuam sendo geradas pela nota; receitas lançadas à mão também geram a conta,
   sem duplicar as que já vieram do XML/PDF.
3. **Exportar Excel** em todas as telas de registros (Contas a pagar e a receber ordenadas por vencimento, com TOTAL).
4. **Ponto: CPF do relógio → cadastro**
   - Carregar arquivo ponto aceita vários AFD de uma vez (um por relógio).
   - Os arquivos da granja trazem o CPF sem o nome: a prévia lista os CPFs sem cadastro, com os horários de
     costume, e o RH escolhe o colaborador. O CPF vai para o cadastro e das próximas vezes entra sozinho.
   - Com a planilha Nome + CPF + PIS em Importar colaboradores, todos ficam ligados de uma vez.
5. Versão 3.2 no rodapé, no logo e no título; cache do app renovado (agrovelyx-v320).

## Como subir
1. Backup em Administração › Backups.
2. GitHub cmtedelgobo/AGROVELYX → Add file → Upload files → arraste o CONTEÚDO da pasta
   (public, src, migrations e os .md) → Commit changes. Mantenha o seu wrangler.jsonc.
3. Não precisa de SQL novo.
4. Espere o deploy, Ctrl+Shift+R, e confira "Versão 3.2" embaixo do logo.

## CARREGAR TICKETS (foto do ticket do comprador + OCR)
Comercial › Outras receitas › botão **📷 CARREGAR TICKETS**.
1. Abre a tela de carga: escolha ou arraste uma ou várias fotos de tickets (dá para tirar alguma antes de ler).
2. **Ler tickets**: o sistema lê cada foto (NF, bruto, tara, líquido = bruto − tara, placa, nº do ticket) e monta a conferência.
3. Cada ticket já vem ligado à nota com o mesmo número, dando preferência às notas **ainda sem ticket**. Se o OCR errou, corrija os números ou escolha outra nota na lista (notas sem ticket primeiro).
4. Confronto na hora: diferença de peso (kg e %), placa confere ou não, NF lida diferente da escolhida, bruto − tara diferente do líquido, dois tickets na mesma nota.
5. **CONFIRMAR** grava em cada nota: Nº do ticket, Peso na balança, Diferença, bruto, tara, placa do ticket e se confere.
- Na conferência, cada linha fica **verde** quando o OCR leu tudo e amarrou na nota, e **laranja** quando faltou ler algo (mostra o que falta: NF, peso, placa ou nota). Ao completar à mão, a linha fica verde.
- Leitura afinada para o ticket da Frisia: NF no campo Observação, pesos "50.520 Kg ( Bruto )", placa da coluna PLACA, Nº do ticket; usa as 2 vias da folha.
- Na tabela Notas de venda, as notas com ticket ficam verdes (laranja se a placa não confere), com o nº do ticket e a placa.
6. Depois de confirmar: **Imprimir / PDF**, **CSV** ou **Excel** da conferência.
- Arquivo novo: public/ticketocr.js (já incluído no index.html e no sw.js).

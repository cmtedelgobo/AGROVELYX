# AGROVELYX Suínos 3.0.3: notas fiscais em PDF

## O que muda

**1. Fábrica de Ração › Entrada de NF-e: botão "Importar notas em PDF"**
(o mesmo botão aparece em Estoque e Patrimônio › Entrada de NF-e)
- Selecione ou arraste **centenas de PDFs de uma vez**. Também aceita fotos das notas.
- O sistema lê cada DANFE no próprio navegador:
  - **PDF com texto**: a leitura é direta e leva menos de 1 segundo por nota.
  - **PDF escaneado** (como as notas de milho do HP Scan): faz OCR em português e lê a **chave de acesso no código de barras**.
- O sistema confere tudo: dígito verificador da chave, CPF/CNPJ, quantidade × valor unitário, soma dos itens, soma das parcelas e se o mês da emissão bate com a chave.
- Aparece uma **tabela de conferência** com filtros: Prontas, Revisar, Já lançadas/repetidas e Erro.
  - Na própria tabela dá para corrigir data, fornecedor, valor, vencimento, chave, categoria do estoque e conversão de unidade.
  - O botão **Ver PDF** abre a nota original para comparar.
- **Exportar CSV** e **Exportar Excel (.xlsx)**: uma linha por item, com chave, número, série, emissão, emitente, destinatário, produto, NCM, CFOP, quantidade, valores, parcelas e avisos.
- Ao clicar em **Lançar**, para cada nota marcada:
  - ☑ **Dar entrada no estoque**: o milho vai para a fábrica de ração em kg, como no XML. O fornecedor é cadastrado automaticamente.
  - ☑ **Gerar contas a pagar**: uma conta por parcela, com o vencimento e o valor da duplicata da nota. Se a nota não tiver parcela, gera 1 conta com vencimento na data de emissão, com o aviso "confira" nas observações.
- Não duplica nada:
  - a mesma chave aparecendo duas vezes na lista fica marcada como "Repetida";
  - nota que já está no estoque ou no contas a pagar fica marcada como "Já lançada".
- Na lista **"Notas já lançadas nesta granja"** entraram os botões Exportar CSV e Exportar Excel. A lista agora mostra até 2.000 notas (antes eram 100).

**2. Comercial › Outras receitas: botão "Importar notas em PDF"**
- Funciona do mesmo jeito, para **notas de venda** (madeira, esterco, sucata…).
- Lança em **Outras receitas** e gera as **Contas a receber** pelas parcelas da nota.

**3. Notas em XML também geram as contas**
- Entrada de NF-e (XML) → gera **contas a pagar** pelas duplicatas do XML.
- Outras receitas › Importar XML → gera **contas a receber**.
- Os formulários de Contas a pagar e Contas a receber ganharam o campo **Chave de acesso**.

## Arquivos do pacote

| Arquivo | Situação |
|---|---|
| `public/nfepdf.js` | **novo**: tela de importação, lançamento e exportação |
| `public/nfepdf_parser.js` | **novo**: leitor do DANFE (campos e conferências) |
| `public/index.html` | carrega os dois arquivos novos; versão 3.0.3 |
| `public/rh/index.html` | só a versão (3.0.3), para o navegador baixar os arquivos novos |
| `public/app.js` | botão PDF em Outras receitas, contas a receber do XML, campo Chave de acesso |
| `public/v24.js` | botão PDF na Entrada de NF-e, contas a pagar do XML, exportar notas lançadas |
| `public/styles.css` | visual da janela de importação |
| `public/sw.js` | guarda os arquivos novos para uso offline (cache v303) |
| `src/v24.js` | lista de notas lançadas: até 2.000 (antes 100) |

Não há tabela nova no banco. O `wrangler.jsonc` não muda e **não vai no pacote**: mantenha o seu.

## Como subir

### 1. Backup
Em Administração › Backups, baixe um backup completo antes de subir.

### 2. Migração 017 (necessária para dar entrada no **estoque**)
A tela de Entrada de NF-e mostra "Execute a migração 017 no D1". Sem essa migração, o estoque por nota não funciona, nem por XML nem por PDF. O contas a pagar funciona mesmo sem ela.

1. Abra Cloudflare › D1 › `agrovelyx-prod` › **Console**.
2. Abra a pasta `migrations/017_console_bloco_a_bloco/` do repositório.
3. Execute os arquivos **017_01.sql até 017_08.sql, em ordem, um por vez**: copie o conteúdo, cole no Console e clique em Execute.
   - Se der erro, pare e me mande um print.
   - A mensagem `No SQL statements detected` quer dizer que o comando não foi executado.
4. Confira com este comando:

```sql
SELECT name FROM sqlite_master WHERE type='table' AND (name LIKE 'agv23_%' OR name LIKE 'agv24_%') ORDER BY name;
```

O resultado esperado é **6 tabelas `agv24_`** e as **10 tabelas `agv23_`** da migração 016.

Os comandos só criam tabelas (`CREATE ... IF NOT EXISTS`): não apagam nem alteram nada do que já existe.

### 3. GitHub
1. No repositório `AGROVELYX`, clique em **Add file › Upload files**.
2. Arraste as pastas **`public`** e **`src`** do zip. Os arquivos com o mesmo nome são substituídos e os outros continuam como estão.
3. Clique em **Commit changes**.
4. No Cloudflare, espere o deploy novo ficar **Ready**.
5. Abra o sistema e aperte **Ctrl+F5**. O rodapé e o menu devem mostrar **Versão 3.0.3**.

### 4. Teste rápido
1. Entre em Fábrica de Ração › Entrada de NF-e › **Importar notas em PDF**.
2. Escolha as notas 610 e 615 de milho. As duas devem aparecer como **Pronta**:
   - Sidnei Alberti e Outros, 18/12/2026
   - R$ 19.900,83 e R$ 19.976,67
   - vencimento 10/01/2027
   - milho em kg
3. Clique em **Exportar Excel** e confira a planilha.
4. Clique em **Lançar**. Depois confira:
   - Financeiro › Contas a pagar: as 2 contas;
   - Estoque de ingredientes: + 36.810 kg de milho.

## Dicas para as 400 notas

- **Na primeira vez**, o navegador baixa o leitor de OCR em português (uns 20 MB). Depois ele fica guardado no computador.
- **Tempo de leitura**: a nota escaneada leva cerca de 5 a 10 segundos e o sistema lê 2 por vez num computador comum. Para 400 notas, conte de 20 a 30 minutos. A nota em PDF com texto é quase instantânea.
- **Deixe a aba aberta** durante a leitura. Se fechar, o sistema avisa.
  - Dá para **Parar leitura** e depois **Continuar**.
  - Também dá para dividir em lotes de 100.
- Para conferir, use o filtro **Revisar**: mostra só as notas em que alguma conferência não bateu. As **Prontas** já vêm marcadas. As de **Revisar** ficam desmarcadas até você conferir e marcar.
- **Exporte o Excel antes de lançar** se quiser guardar a conferência.
- **Anotações à mão na nota** (por exemplo "+ frete" escrito a caneta) são ignoradas. Se o frete for uma conta separada, lance à mão no Contas a pagar.
- O sistema não guarda o PDF original. Ele lê o arquivo e grava só os dados da nota.
- O leitor (pdf.js, tesseract.js e zxing) é carregado da internet (cdnjs/jsdelivr) **só quando você usa o botão**, igual à importação de certificados do RH.

---

# 3.0.3.1: ticket da balança, frete e excluir nota

**Na importação de PDF (compras)**, a tabela de conferência ganhou duas colunas novas:
- **Transportador / placa / frete**
  - Transportador e placa vêm lidos da nota.
  - **Frete por conta (CIF/FOB)** também vem lido da nota (campo "Frete por conta" do DANFE ou `modFrete` do XML).
  - O **Valor do frete (R$)** você digita à mão.
- **Ticket da balança**
  - **Nº do ticket** e **Peso na balança (kg)** você preenche.
  - O sistema mostra o **peso da nota** (peso líquido do DANFE) e a **DIFERENÇA** em kg e %: vermelho quando falta, verde quando sobra.

**Em "Notas já lançadas nesta granja"**:
- Colunas novas: Transportador/placa, Frete (com CIF/FOB), Ticket, Peso da nota, Peso na balança e **Diferença**.
- Botão **Informar ticket / Alterar ticket**: abre uma janela com ticket, peso na balança, peso da nota, transportador, placa, CIF/FOB e valor do frete. A diferença aparece na hora.
- Botão **Excluir**: tira a nota do sistema para importar de novo. Sai junto:
  - a entrada no estoque,
  - as compras da fábrica geradas por ela,
  - as contas a pagar **em aberto** dessa nota,
  - o ticket.

  Contas já pagas são mantidas. Se parte do estoque da nota já teve saída ou entrou numa ordem de produção, o sistema não deixa excluir.

**O Excel e o CSV** (da importação e das notas lançadas) trazem: Transportador, Placa, Modalidade do frete, Valor do frete, Peso da nota (kg), Nº do ticket, Peso na balança (kg), Diferença (kg) e Diferença (%). Também foram corrigidos:
- "Lançada em" agora sai no horário de Brasília;
- número e série saem como número.

**As notas em XML** também gravam transportador, placa, CIF/FOB e peso líquido. O ticket você informa pelo botão.

Sem SQL novo: o ticket fica em `erp_records` (tipo "Pesagens de NF-e").
Arquivos: os mesmos da 3.0.3 (`public/` e `src/v24.js`). Rodapé: **Versão 3.0.3.1**.

---

# 3.0.3.2: frete FOB vira conta a pagar ao transportador

Quando a nota tem frete **FOB** (por conta da granja) e você informa o **valor do frete**, o sistema gera **mais uma conta a pagar**, em nome do **transportador**, com:
- Descrição: "Frete NF 615/920 — ROSNEI RIBEIRO · placa CPR7I87 · FOB"
- Número do documento: "Frete NF 615/920"
- NF-e referente, transportador, placa, **data do serviço**, CIF/FOB e valor
- Vencimento = data do serviço (confira e ajuste no Contas a pagar)
- Centro de custo: "Frete de insumos"

Como funciona:
- **Onde gera:** na importação de PDF (data do serviço = data da nota) e no botão **Informar/Alterar ticket** (lá a data do serviço é editável).
- **Ao alterar o valor depois:** a conta do frete é atualizada, se ainda estiver em aberto.
- **Frete CIF** (já embutido no preço da nota): não gera conta.
- **Ao excluir a nota:** a conta do frete em aberto sai junto.

Rodapé: **Versão 3.0.3.2**. Mesmos arquivos, sem SQL.

---

# 3.0.3.3: excluir e combinar fornecedores da fábrica

Em **Fábrica de Ração › Fornecedores da fábrica**:
- **Combinar fornecedores**: botão no topo da tela. Quando o sistema encontra dois cadastros com o mesmo CPF/CNPJ ou o mesmo nome, também aparece o aviso "Parecem duplicados", com um botão **Combinar**.
  - Você marca qual cadastro **fica** e quais **juntar** nele.
  - Ingredientes, compras, notas, contratos e lotes do estoque passam para o que fica.
  - Ingrediente com o mesmo nome vira um só.
  - Os campos vazios do que fica são completados com os dos outros.
  - Os duplicados são apagados.
- **Excluir**: botão em cada fornecedor. Só funciona se o fornecedor não tiver nenhum lançamento (compra, nota, contrato ou lote). Se tiver, use Combinar ou Inativar, para não perder o histórico.

**Correção:** com "Dar entrada no estoque" marcado, a importação de PDF agora lança uma nota por vez. Lançar várias notas ao mesmo tempo podia cadastrar o mesmo fornecedor novo duas vezes (foi o que duplicou o "SIDNEI ALBERTI E OUTROS").

Arquivo novo: `public/fornecedores.js`. Rodapé: **Versão 3.0.3.3**. Sem SQL.

---

# 3.0.3.4: CPF e admissão dos colaboradores (RH)

**RH › Colaboradores › Importar colaboradores (Excel/CSV)** agora lê também **CPF**, **PIS** e **Admissão**. Use a planilha RELAÇÃO.xlsx, com as colunas Nome | CPF | Admissão.

- **CPF:** os zeros à esquerda são recompostos (ex.: 6429309967 vira 064.293.099-67) e o CPF é conferido. Se for inválido, não é gravado e aparece um aviso.
- **Admissão:** aceita 28/10/2025, 2025-10-28 ou data do Excel.
- **Como acha quem já existe:** pela matrícula, pelo **CPF** ou pelo nome. Se o cadastro ainda não tem CPF e o nome é **parecido** (por exemplo, "Vivian Dzulinski" × "VIVIAN GABRIELY DZULINSKI"), o sistema atualiza esse cadastro, mantém o nome que já estava e mostra "nome parecido: …" na prévia para você conferir.
- Quem não existe entra como **Novo**. Campo vazio na planilha não apaga nada do que já está cadastrado.

**Ponto (Carregar arquivo AFD):** quando nenhum CPF/PIS do arquivo está nos cadastros, a prévia agora explica o motivo e o que fazer, em vez de deixar o botão Confirmar apagado sem dizer nada.

**Teste com a RELAÇÃO.xlsx:** 54 colaboradores, todos com CPF válido. Os 14 CPFs do arquivo AFD de 20 e 21/12 estão na lista. Depois de importar, carregue de novo o mesmo AFD: as 26 marcações devem ser identificadas.

Arquivos a mais nesta versão: `public/v26.js` e `public/rh.js`. Rodapé: **Versão 3.0.3.4**. Sem SQL.

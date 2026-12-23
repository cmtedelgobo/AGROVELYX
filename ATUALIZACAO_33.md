# Stratéchne Suínos 3.3.2 (ex-AGROVELYX)

## Novo nome: Stratéchne Suínos (mesmas cores e o porquinho)
- Logo novo (public/stratechne-suinos-logo.png) no menu lateral e na tela de login. Clicar no logo continua voltando ao Dashboard.
- Nome trocado em todas as telas, títulos da aba, rodapés, relatórios em PDF/Excel, impressão dos tickets, portal de admissão e app instalado (PWA: "Stratéchne Suínos", atalho "Strat Suínos").
- /RH passa a se chamar **Stratéchne RH**.

## O que NÃO mudou (de propósito, para não perder nada)
- Endereço do sistema (agrovelyx.delgobo-ericluiz.workers.dev), nome do Worker, banco D1, R2 e chaves internas.
- Backups antigos continuam sendo aceitos.
- Coletor do relógio: pasta C:\AgroVelyx, script e tarefa "Coletor AgroVelyx" ficam iguais, para não quebrar quem já instalou.
- Ícones do app (só o porquinho, sem nome).

Para trocar o endereço para algo como stratechne-agro...workers.dev ou um domínio próprio, fazemos à parte (muda o wrangler e precisa redirecionar o endereço antigo).

## Exportar no topo
- Em todas as telas de registros (Outras receitas, Contas a pagar, Contas a receber etc.), os botões **Exportar Excel** e **Exportar CSV** ficam no topo da tela.

## Outras receitas: uma lista só
- A tela mostra **uma única tabela, "Receitas lançadas"** (acabou a lista repetida embaixo), ocupando a largura toda, com busca.
- Cada linha: **👁 Ver** (ficha completa + contas a receber da nota), **✏️ Editar**, **⚖️ Ticket** e **🗑 Excluir**.
- Excluir apaga a receita e as contas a receber EM ABERTO da nota (pede confirmação). Se alguma conta já foi recebida, não deixa excluir: use Editar › Situação: Cancelado.
- Servidor: nova rota /api/v24/receita/delete (src/v24.js).

## Escala sem cargo (só o nome)
- Impressão da escala por setor, escala individual, termo de ciência, visualização na tela e Excel/CSV da escala da semana: aparece só o nome do colaborador, sem cargo e sem matrícula na grade.
- O cargo continua no cadastro do colaborador e no relatório interno de escalas.

## Aviso de sucesso ou erro
- Todo arquivo baixado (Excel, CSV, PDF, backup, modelo) avisa "baixado com sucesso" (verde ✅).
- Se der erro ao importar, exportar ou gravar, aparece aviso vermelho ❌ com o motivo, que fica mais tempo na tela.

## Backup só quando pedir
- Acabou o backup automático: não baixa mais nada ao entrar no sistema nem ao abrir o RH.
- Backup total: Administração › Backup › "Salvar backup total do sistema". Backup do RH: RH › Backups.

## Status dos tickets nas Receitas lançadas
- Barra de status no topo da tabela: **N notas totais · N com ticket · N sem ticket** (conta só notas fiscais não canceladas).
- Clicar em "com ticket" ou "sem ticket" filtra a tabela (clicar de novo, ou em "notas totais", mostra tudo). Funciona junto com a busca.
- Nota com ticket: linha **verde** com faixa verde à esquerda. Nota sem ticket: linha **laranja** com faixa laranja (precisa de atenção).

## Foto do ticket direto na nota
- No "⚖️ + Ticket" de cada nota: botão **📷 Ler foto do ticket**. Preenche nº do ticket, peso líquido e placa; avisa se a NF ou a placa do ticket não batem com a nota. Confira e salve.

## Outras receitas › Confrontar notas (tela nova)
- Menu Comercial › Outras receitas abre duas opções: **↳ Editar notas** (a tela de sempre) e **↳ Confrontar notas**.
- Três botões para importar o resumo de pesagens que o comprador (ex.: Frisia) manda: **1 · Excel** (.xlsx, .xls, .csv), **2 · PDF** e **3 · Foto**. Também dá para arrastar os arquivos.
- O sistema lê cada pesagem (NF, data, placa, bruto, tara, líquido, ticket) e confronta linha por linha com as notas lançadas:
  - **Verde – Confere**: peso igual ao ticket lançado (dentro da tolerância, padrão 10 kg) e placa igual.
  - **Laranja – Divergência**: peso diferente, placa diferente, pesagem antes da data da nota, ou nota ainda sem ticket no sistema.
  - **Vermelho – Falta**: pesagem do relatório sem nota no sistema, ou nota do período (do mesmo comprador) que não aparece no relatório.
- Filtros por status, tolerância ajustável e relatório em **PDF**, **Excel** e **CSV** (com a observação de cada linha).
- Arquivo novo: public/confronto.js (já no index.html e no sw.js).

## 3.3.2 · Versão de celular
- Acabaram as letras empilhadas: as tabelas não quebram mais as palavras letra por letra; quando não cabem, rolam para o lado.
- No celular, as tabelas principais viram **cartões** (cada linha um cartão, com o nome do campo ao lado): Receitas lançadas, Confrontar notas, conferência dos tickets e resumo dos tickets.
- Janelas (modais) ocupam a tela toda no celular; aviso verde/vermelho fica na largura da tela.

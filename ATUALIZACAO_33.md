# Stratéchne Suínos 3.3 (ex-AGROVELYX)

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

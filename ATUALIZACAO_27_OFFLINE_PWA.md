# AGROVELYX 2.7 · App no celular (PWA) + Modo offline

## O que muda
1. **Ícone próprio no iPhone e no Android.** Ao "Adicionar à Tela de Início", aparece o porquinho do AgroVelyx (não mais a letra A). O app abre em tela cheia, sem a barra do Safari, com o nome "AgroVelyx".
2. **Modo offline de verdade.**
   - Sem internet, o sistema inteiro fica **LARANJA** e aparece uma faixa no topo: "MODO OFFLINE · X aguardando envio".
   - Nenhum erro de "não foi possível salvar na nuvem". O lançamento é salvo no aparelho e a mensagem diz: "Salvo neste aparelho. Será enviado quando a internet voltar."
   - Quando a internet volta, os lançamentos são enviados sozinhos, na ordem em que foram feitos. O tema volta ao **VERDE** e a faixa mostra "✓ Online · X lançamentos enviados".
   - **Lançamento novo só soma. Edição sobrepõe apenas aquele registro, pela ID.** Nada é apagado nem duplicado. Se a conexão cair no meio do envio, reenviar não duplica.
   - Dá para fechar e abrir o app sem internet: ele abre com os dados da última vez que esteve online.
   - Se o servidor recusar algum lançamento feito offline (exemplo: o animal foi inativado por outra pessoa enquanto você estava sem sinal), ele aparece em "Ver recusados" na faixa do topo, com o motivo.
   - Os dados guardados no aparelho ficam **criptografados** (AES-GCM, chave que não sai do navegador).
   - O botão "Sair" não deixa sair se houver lançamentos não enviados, para não perder dados.

## O que funciona sem internet
- Todos os cadastros e lançamentos pelos formulários (Novo lançamento / Editar), incluindo os do RH.
- Lançamentos de manejo por animais em lote (cio, cobertura, parto, desmame, vacinação etc.).
- Mudança de fase/lote/instalação do animal.
- Consultas de tudo o que já estava carregado.

## O que continua precisando de internet (aparece um aviso claro, sem erro)
- Importação de planilhas do S4 e de NF-e (XML); ordens de produção e confirmação de produção; compras e saídas de estoque da fábrica.
- Envio e abertura de PDFs/arquivos (R2), backup total, usuários e permissões, troca de senha, primeiro login no aparelho.

## Arquivos alterados
- `public/offline.js` (NOVO): modo offline, fila, sincronização e faixa de conexão.
- `public/manifest.webmanifest` (NOVO) e pasta `public/icons/` (NOVA): ícones do app.
- `public/sw.js`: guarda as telas para abrir sem internet (inclui o /rh).
- `public/index.html` e `public/rh/index.html`: ícone, manifesto e carregamento do offline.js (versão ?v=270).
- `public/styles.css`: tema laranja do modo offline e faixa do topo (no fim do arquivo).
- `public/app.js`: mensagens ajustadas; o botão "SALVAR DADOS OFFLINE" saiu (o salvar normal já funciona offline); "Sair" protege lançamentos pendentes.
- `src/v231.js`: lançamentos em lote e movimentações enviados depois de offline não duplicam se forem reenviados.
- Não há migração de banco (D1). Nada no wrangler.jsonc muda.

## Como publicar
1. Substitua no GitHub (AGROVELYX) os arquivos acima (ou suba a pasta inteira deste pacote) e dê commit.
2. Aguarde o deploy do Worker terminar (a mudança em `src/v231.js` precisa ir para o servidor).
3. Abra o sistema no computador e dê **Ctrl+Shift+R** uma vez.

## No iPhone (importante)
1. Se já existe um atalho antigo na tela inicial (o da letra A), **apague**. O iPhone guarda o ícone antigo.
2. Abra **agrovelyx.delgobo-ericluiz.workers.dev** no **Safari**, toque em **Compartilhar → Adicionar à Tela de Início**.
3. Abra pelo ícone novo e **faça login dentro do app** (o app da tela inicial não usa o login do Safari).
4. Com internet, navegue uma vez pelas telas principais. Depois disso ele funciona offline.

## Como testar o offline
1. Com o app aberto e logado, ligue o **modo avião**. O tema fica laranja.
2. Faça um lançamento de teste. Aparece "1 aguardando envio".
3. Feche o app, abra de novo (ainda no modo avião): o lançamento continua lá.
4. Desligue o modo avião. Em até 15 segundos (ou tocando em "Verificar conexão") o tema volta ao verde e aparece "1 lançamento enviado".
5. Confira o registro no computador.

---

# Também no 2.7 · Importador de colaboradores (RH → Colaboradores → Importar colaboradores)
Agora aceita a relação de colaboradores do jeito que sai da folha:
- **Matrícula** (colunas "Cadastro", "Matrícula", "Chapa" ou "Registro").
- **Situação**: "Trabalhando" e "Férias" viram **Ativo**; "Demitido/Desligado" vira **Desligado**; o resto (Auxílio Doença, Aposentadoria, Licença…) vira **Afastado**, guardando o texto original em "Situação na folha".
- Nome e cargo em letras normais: "ADRIANO DOS SANTOS" → "Adriano dos Santos"; "AUX.MANUTENCAO" → "Aux. Manutenção"; "AUX.PROD.AGROP II" → "Aux. Prod. Agrop. II".
- Coluna única **"FUNÇÃO - SETOR"** é separada em Cargo e Setor. O setor é padronizado (CRECHE → Creche, GESTACAO → Gestação, FABRICA DE RAÇÃO/RACAO → Fábrica de ração…), usando a grafia que já existir no sistema.
- Quem já existe é encontrado pela **matrícula** e, se não tiver, pelo nome. Reimportar a mesma planilha não duplica nada e **corrige** quem foi importado antes com cargo e setor juntos.
- Se a matrícula da planilha já pertencer a **outra pessoa** no sistema, a linha aparece como **Conflito** e não é importada.
- Gerente sem setor na folha entra no setor **Gerência**.
- Só a **primeira aba** do Excel é lida. Importe cada granja logado nela.
- Arquivo alterado: `public/v26.js`.

---

# 2.7.1 · RH: busca de colaborador e advertência de ponto
- Campo **"Buscar colaborador"** em todos os formulários do RH que pedem colaborador (ocorrências, férias e ausências, ASO, CAT, treinamentos). Busca por nome, matrícula ou setor; com um resultado só, ele já fica selecionado; Enter escolhe o primeiro.
- Novo tipo de ocorrência: **"Advertência — ausência do registro de ponto"**, que preenche a descrição com um texto padrão (dá para editar).
- `sw.js`: com internet, o app sempre carrega a versão mais nova dos arquivos (antes podia precisar recarregar duas vezes).
- **Advertências e suspensões nos Documentos do colaborador** (Colaboradores → Ver documentos), na aba "Advertência / suspensão", mesmo sem anexo. Cada uma vem com o **termo pronto** (Abrir → "Imprimir / salvar em PDF"): dados do colaborador, fato, local e data, e linhas de assinatura do colaborador, do empregador e de duas testemunhas (para o caso de recusa). A via assinada, anexada na ocorrência, aparece junto como "via assinada" e entra no ZIP.
- **Relógio de ponto** virou menu com dois itens: **Integração do relógio** (guia para tirar o AFD do Control iD / SmartPonto e importar) e **Pontos não batidos**.
- O AFD agora também lê o **cadastro de pessoas do relógio** (nome + CPF/PIS). Quem não tem CPF no AgroVelyx é ligado pelo nome e o CPF é gravado no cadastro ao confirmar.
- **Pontos não batidos**: cruza a escala de cada dia com as marcações (últimos 7, 15 ou 30 dias, sem contar hoje): dia de trabalho sem nenhuma marcação, só 1 marcação, número ímpar ou intervalo não marcado. Botões Ajuste / Falta / Advertência abrem a ocorrência já preenchida; com ocorrência lançada no dia, a linha conta como tratada.
- **Painel do RH**: novo quadro "Pontos não batidos"; "Colaboradores ativos" não conta mais os afastados (mostra quantos são) e "Ausentes hoje" passa a incluí-los.
- **Cartão ponto** (Relógio de ponto → Cartão ponto): busca o funcionário por nome ou matrícula, escolhe o mês e mostra dia a dia escala, marcações, trabalhado, previsto, extra 50% (dia normal), extra 100% (folga/feriado), atraso/falta e observações, com totais. Tolerância de 10 min/dia (CLT art. 58 §1º). Botão **Imprimir cartão ponto** com linha de assinatura.
- **Acertar ponto**: em cada dia, "Acertar" permite incluir marcações esquecidas e desconsiderar marcações erradas, com motivo obrigatório. O AFD original não é alterado; o acerto fica registrado à parte (quem, quando, motivo) e aparece como "ponto acertado".
- **Fechamento**: resumo do período de todos os funcionários (dias, horas, extras, atrasos, faltas, marcações ímpares), dia de início do período configurável (ex.: 21 a 20), **Fechar período** (bloqueia acertos; reabrir exige motivo), planilha CSV para a folha e impressão de todos os cartões.
- Dias sem arquivo do relógio importado não contam como falta.
- **Regras do fechamento** na tela Fechamento: dia de início do período, tolerância diária (minutos) e tipo de trabalho noturno (Rural — pecuária 20h–4h 25%, padrão; Rural — agricultura 21h–5h 25%; Urbano 22h–5h 20% com hora reduzida). Hora extra paga, sem banco de horas.
- **Horas noturnas** calculadas no cartão ponto, no fechamento e na planilha.
- **Turno que vira a noite** (ex.: guarda 19:00–07:00): a saída da manhã seguinte conta no dia da entrada (aparece com ⁺¹); no acerto, a saída esquecida vai sozinha para o dia seguinte.
- **Escala 12x36** (Escalas → Definir escala → 12x36): trabalha um dia e folga o outro a partir da data de início. Arquivo alterado: `public/v26.js`.
- Dia com marcação ímpar não calcula horas até o ponto ser acertado.
- **Chefia por setor** (Organograma detalhado → "Definir chefia por setor"): escolhe o gerente e o chefe de cada setor (já sugere encarregados, líderes e supervisores pelo cargo); todos do setor passam a responder ao chefe e os chefes ao gerente. Setor sem chefe responde direto ao gerente. Ao editar alguém sem superior, o organograma já sugere a chefia do setor.
- Arquivos alterados: `public/rh.js`, `public/v26.js`, `public/styles.css` e `public/sw.js`.

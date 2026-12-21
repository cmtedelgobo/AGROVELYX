# AGROVELYX 3.0.2

## O que mudou
1. **Escalas: filtro de datas.** Na Escala da semana há "De" e "Até" (calendário), "Esta semana", "Próxima semana" e ◀ ▶, que andam o período inteiro. O período vai até 62 dias. O Excel e o CSV saem com o período escolhido.
2. **Comercial › Outras receitas (novo).** Para a venda de madeira de eucalipto e outras receitas que não são animais (esterco, sucata, arrendamento).
   - **Importar XML da NF-e:** preenche comprador, data, número/série, quantidade, unidade, valor e a chave de acesso. A categoria é identificada pelos produtos da nota. Avisa se a nota já foi lançada ou se o CFOP é de entrada (nota de compra).
   - **Sem nota:** ao escrever a descrição, a categoria aparece sozinha (ex.: "esterco" → Esterco / biofertilizante). Se você escolher a categoria à mão, ela não muda mais.
   - O valor total é calculado por quantidade × valor unitário e pode ser mudado à mão.
3. **Logo do menu.** Mostra só "Suínos", sem o 2.0, com a versão do sistema logo abaixo. Clicar no logo volta ao Dashboard Geral. No /RH, clicar no nome volta ao Painel do RH.
5. **Configurador de escala: quadro de setores.** Cada setor tem os botões ✎ Editar (escala do setor), 👁 Ver (abre a Escala da semana já filtrada) e 🖨 Imprimir (escala e termo de adesão). Mostra também quantas pessoas do setor têm escala e o horário.
4. **Coletor automático do relógio de ponto (Control iD iDClass).**
   - A API do relógio só funciona dentro da rede da granja: o relógio não fica na nuvem. Por isso um programa (coletor-agrovelyx.ps1) roda num computador da granja, busca o AFD novo no relógio de 15 em 15 minutos e envia para o AgroVelyx com uma chave própria.
   - RH › Relógio de ponto › Conexão com o sistema de ponto: cadastre o IP do relógio → "Ligar coletor automático" → baixe o arquivo e siga os passos na tela.
   - O AgroVelyx importa sozinho o que chegou quando alguém abre o RH (ou pelo botão "Importar agora o que chegou"). Usa a mesma leitura do AFD carregado à mão e liga o funcionário pelo CPF (ou pelo nome exatamente igual ao do relógio).
   - CPF ainda sem cadastro: o arquivo espera até 7 dias e entra assim que o CPF for cadastrado.
   - A chave pode ser desligada a qualquer momento. Gerar uma nova chave desliga a anterior.
   - Tabelas novas no D1 (agv30_ponto_coletor e agv30_ponto_afd) são criadas sozinhas no primeiro uso; o arquivo migrations/030_ponto_coletor.sql fica como referência.

## Como subir
1. GitHub cmtedelgobo/AGROVELYX → Add file → Upload files → arraste o CONTEÚDO da pasta (public, src, migrations e os .md) → Commit changes.
2. Espere o deploy do Cloudflare e aperte Ctrl+Shift+R.
3. Confira o rodapé e o logo: "Versão 3.0.2".

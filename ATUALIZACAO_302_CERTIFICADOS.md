# AGROVELYX 3.0.2 — Certificados antigos e afastados na escala

## O que mudou
1. **RH › Treinamentos** virou um grupo com três telas:
   - **Treinamentos**: igual a antes, com dois botões novos no topo.
   - **Certificados**: todos os certificados (emitidos pelo sistema e importados) numa lista só, com situação
     (Em dia, Vencendo, Vencido, Sem validade, Substituído, Cancelado), busca, filtro por origem, CSV, editar e cancelar os importados.
   - **Importar certificados antigos**: arraste vários PDFs/fotos de uma vez.
2. **Como a importação funciona**
   - O navegador lê cada arquivo: PDF com texto direto; PDF escaneado ou foto pelo OCR em português (opção marcada por padrão).
   - Reconhece sozinho: **colaborador** (pelo CPF ou pelo nome do cadastro), **treinamento** (NRs mais comuns, treinamentos já cadastrados ou o nome escrito no certificado), **data**, **validade**, **carga horária**, **empresa que ministrou** (com CNPJ) e **instrutor**.
   - Validade: usa a data escrita no certificado; se não tiver, calcula pela reciclagem da NR (NR-35 e NR-10: 24 meses; NR-33 e Brigada: 12 meses) ou pela validade do treinamento cadastrado. As outras ficam em branco para você preencher.
   - PDF com um certificado por página (vários colaboradores) é separado sozinho, uma linha por página.
   - Tudo aparece numa tabela para conferir: verde = pronto, amarelo = conferir, vermelho = falta dado, cinza = já cadastrado (vem desmarcado). Botão **Ver** mostra o arquivo e o texto lido lado a lado.
   - Só grava quando você clica em **Importar**. O arquivo original vai para o R2 (pasta `certificados`).
3. **Substituído**: quando a pessoa tem um certificado mais novo do mesmo treinamento (ex.: NR-35 de 2021 e de 2023), o antigo não gera mais aviso de vencido no Painel do RH nem em Treinamentos.
4. Os certificados importados aparecem também na **ficha do colaborador** (Histórico) e em **Ver documentos**, com o arquivo original, e entram no backup com anexos.
5. O link público de verificação (`/api/public/certificado/...`) continua só para os certificados emitidos pela granja; os importados (de outras empresas) não aparecem lá, para a granja não "atestar" certificado de terceiro.
6. **Escala da semana: afastados em vermelho.** Fica vermelho o quadrado de quem está com Situação "Afastado" no cadastro (a semana toda) e os dias de Atestado, Afastamento ou Licença lançados em Férias e ausências. Esses dias não contam no total "Trabalhando". Férias continuam em azul.
7. Versão 3.0.2 no rodapé e no título; cache do app renovado (agrovelyx-v302).

## Como subir
1. No GitHub (cmtedelgobo/AGROVELYX), envie as pastas `public/` e `src/` do pacote por cima das atuais e faça o commit.
   Arquivos alterados: `public/certimport.js` (novo), `public/rh.js`, `public/rh/index.html`, `public/index.html`, `public/sw.js`, `public/v24.js`, `public/v26.js`, `src/rh.js`.
2. **Não precisa rodar SQL** e **não mexa no `wrangler.jsonc`**.
3. Espere o deploy do Cloudflare ficar `Ready` e aperte Ctrl+Shift+R (no celular, feche e abra o app).

## Conferir depois de subir
- Rodapé do /rh mostra "Versão 3.0.2".
- RH › Treinamentos › **Importar certificados antigos**: envie 2 ou 3 certificados de teste e confira a tabela.
- Clique em **Importar**, depois abra **Certificados** e a ficha do colaborador.
- RH › Escalas › Escala da semana: um colaborador afastado aparece com os quadrados em vermelho.

## Limitações
- O cadastro não guarda a data de início do afastamento: quem está "Afastado" no cadastro aparece vermelho em qualquer semana que você abrir, inclusive semanas passadas. Para marcar o período certinho, lance o afastamento em Férias e ausências.
- A leitura precisa de internet (o leitor de PDF e o OCR são baixados na primeira vez; o OCR em português tem alguns MB).
- OCR de foto torta ou escura erra mais: confira nome e datas nessas linhas.
- Até 40 páginas por PDF e 10 MB por arquivo.
- O reconhecimento foi testado com certificados de exemplo, não com os certificados reais da granja; os primeiros lotes merecem conferência com calma.

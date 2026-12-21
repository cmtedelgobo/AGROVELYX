# AGROVELYX 3.0.1 — Jornada padrão e Configurador de escala

## O que mudou
1. **Jornada padrão** (RH › Configurações do RH)
   - Entrada 07:30 e saída 16:54 para todos.
   - Almoço: Escritório, Administração e Gerência 12:00–13:00; demais setores 11:30–12:30.
   - Tabela por setor para mudar o horário só daquele setor (mostra horas/dia e horas/semana).
   - Toda escala nova já vem com o horário do setor: "+ Definir escala", "Escala do setor" e "Gerar escala automática". Guardas (12x36) continuam 19:00–07:00.
   - Caixa "Atualizar também as escalas já cadastradas a partir de [data]": encerra a escala antiga no dia anterior e cria a nova com o horário do setor. O passado não muda e o rodízio de folgas continua igual.
2. **"Escalas cadastradas" passa a se chamar "Configurador de escala".**
3. **Gerar escala automática** agora tem **Início e Fim da escala** (fim vazio = sem data para acabar).
4. Versão 3.0.1 no rodapé e no título; cache do app renovado (agrovelyx-v301).

## Como subir
1. No GitHub (cmtedelgobo/AGROVELYX), envie todos os arquivos do pacote por cima dos atuais (mesmas pastas) e faça o commit.
2. Espere o deploy do Cloudflare terminar.
3. Abra o sistema e aperte Ctrl+Shift+R (no celular, feche e abra o app).

## Conferir depois de subir
- Rodapé mostra "Versão 3.0.1".
- RH › Configurações do RH › quadro "Jornada padrão".
- Escalas › "Configurador de escala".
- Para aplicar a jornada nas escalas atuais: marque a caixa, escolha a data e clique em Salvar configurações.

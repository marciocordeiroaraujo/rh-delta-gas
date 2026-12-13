# Webhook do Asaas — passo a passo (Fase 9C)

Cobrança mensal de **R$ 100,00** por conta, com PIX, boleto ou cartão. O app **não** fala com o
Asaas diretamente: ele chama a Edge Function `asaas-checkout`, e o Asaas avisa cada pagamento na
`asaas-webhook`. A **chave do Asaas vive só nos segredos do Supabase**.

## 1) Publicar as funções (preciso do token pessoal do Supabase)

```powershell
cd app-rh
$env:SUPABASE_ACCESS_TOKEN = '<token pessoal sbp_...>'
npx supabase functions deploy asaas-checkout --project-ref oeqyqodhgvayjtjcguoh --use-api
npx supabase functions deploy asaas-webhook  --project-ref oeqyqodhgvayjtjcguoh --use-api --no-verify-jwt
npx supabase secrets set ASAAS_API_KEY="<chave do Asaas>" ASAAS_WEBHOOK_TOKEN="<token do webhook>" --project-ref oeqyqodhgvayjtjcguoh
```

## 2) URL do webhook (o que colar no Asaas)

```
https://oeqyqodhgvayjtjcguoh.supabase.co/functions/v1/asaas-webhook
```

## 3) Onde configurar no Asaas

Painel do Asaas → **Integrações → Webhooks → Adicionar webhook** (ou via API: `POST /v3/webhooks`).

- **URL:** a de cima
- **E-mail:** o seu (para avisos de falha de entrega)
- **Token de autenticação:** invente uma sequência longa (ex.: 40 caracteres aleatórios). Esse mesmo
  valor vai no segredo `ASAAS_WEBHOOK_TOKEN` — é por ele que a função recusa chamadas falsas.
- **Versão da API:** v3
- **Fila de sincronização / “sincronizar cobranças antigas”:** **deixe DESMARCADA** (senão o Asaas
  reenvia cobranças antigas e pode marcar contas como vencidas sem motivo).

## 4) Eventos a marcar

| Evento no Asaas | O que a função faz |
|---|---|
| `PAYMENT_RECEIVED` | **libera o acesso** (`ativa`), vencimento = vencimento da cobrança + 1 mês |
| `PAYMENT_CONFIRMED` | idem (cartão confirmado) |
| `PAYMENT_ANTICIPATED` | idem (pagamento antecipado) |
| `PAYMENT_OVERDUE` | marca **vencida** (o app bloqueia e mostra a tela de assinatura) |
| `PAYMENT_REFUNDED` | marca **cancelada** |
| `PAYMENT_PARTIALLY_REFUNDED` | marca **cancelada** |
| `PAYMENT_CHARGEBACK_REQUESTED` | marca **cancelada** |
| `PAYMENT_CHARGEBACK_DISPUTE` | marca **cancelada** |
| `PAYMENT_DELETED` | marca **cancelada** |

Os demais eventos (`PAYMENT_CREATED`, `PAYMENT_UPDATED`, `PAYMENT_CHECKOUT_VIEWED`,
`SUBSCRIPTION_*`, etc.) podem ficar desmarcados — a função responde `ok` e ignora.

## 5) Como o app se comporta

1. A conta entra (`pendente`) e vê a tela “Conta aguardando liberação” com o formulário
   **Assinar R$ 100,00/mês** (CPF/CNPJ + PIX, cartão ou boleto).
2. Ao clicar, o app chama a função, que cria/reaproveita o cliente no Asaas, cria a assinatura
   mensal e devolve o link da 1ª cobrança — o app **abre no navegador** (PIX/cartão/boleto).
3. O Asaas avisa o pagamento no webhook e a licença passa a **ativa** com o vencimento de 1 mês.
4. A pessoa clica em **“Verificar novamente”** (ou reabre o app) e entra: passa a ver
   **“Mensal · N dias”** no cabeçalho. A cada mês o Asaas gera a cobrança automaticamente; se atrasar,
   o webhook marca **vencida** e o app bloqueia com opção de pagar de novo.

## 6) Cobrança realmente automática (cartão)

O Asaas só debita sozinho quando guarda o cartão do cliente. Isso acontece quando o pagamento é feito
**com cartão na página do Asaas** marcando a opção de usar o cartão nas próximas cobranças — por isso
a função usa “assinatura + link”, que é o fluxo seguro (nunca pedimos o cartão dentro do app, o que
exigiria certificação PCI).

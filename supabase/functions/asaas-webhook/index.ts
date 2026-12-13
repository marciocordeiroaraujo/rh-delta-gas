/**
 * Edge Function: asaas-webhook (sem dependências — só fetch).
 * Recebe os avisos do Asaas e mantém `assinaturas` em dia (libera/bloqueia o acesso).
 * Só aceita chamadas com o cabeçalho `asaas-access-token` igual ao segredo.
 */
const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? ''
const SERVICO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''

const responder = (dados: unknown, status = 200): Response =>
  new Response(JSON.stringify(dados), { status, headers: { 'Content-Type': 'application/json' } })

async function rest(caminho: string, opcoes: RequestInit = {}): Promise<Response> {
  return fetch(`${SUPABASE_URL}/rest/v1${caminho}`, {
    ...opcoes,
    headers: {
      apikey: SERVICO,
      Authorization: `Bearer ${SERVICO}`,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
      ...(opcoes.headers ?? {})
    }
  })
}

function statusDoEvento(evento: string): 'ativa' | 'vencida' | 'cancelada' | null {
  switch (evento) {
    case 'PAYMENT_RECEIVED':
    case 'PAYMENT_CONFIRMED':
    case 'PAYMENT_ANTICIPATED':
      return 'ativa'
    case 'PAYMENT_OVERDUE':
      return 'vencida'
    case 'PAYMENT_REFUNDED':
    case 'PAYMENT_PARTIALLY_REFUNDED':
    case 'PAYMENT_CHARGEBACK_REQUESTED':
    case 'PAYMENT_CHARGEBACK_DISPUTE':
    case 'PAYMENT_DELETED':
      return 'cancelada'
    default:
      return null
  }
}

/** Vencimento da licença = data da cobrança + 1 mês. */
function vencimento(dueDate?: string): string | null {
  if (!dueDate) return null
  const data = new Date(`${dueDate}T12:00:00Z`)
  if (Number.isNaN(data.getTime())) return null
  data.setUTCMonth(data.getUTCMonth() + 1)
  return data.toISOString().slice(0, 10)
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return responder({ ok: false, erro: 'Use POST.' }, 405)

  const segredo = Deno.env.get('ASAAS_WEBHOOK_TOKEN') ?? ''
  const recebido = req.headers.get('asaas-access-token') ?? ''
  if (!segredo || recebido !== segredo) {
    return responder({ ok: false, erro: 'Token do webhook inválido.' }, 401)
  }
  if (!SERVICO) return responder({ ok: false, erro: 'Segredos não configurados.' }, 500)

  const evento = (await req.json().catch(() => ({}))) as {
    event?: string
    payment?: {
      customer?: string
      subscription?: string
      externalReference?: string
      dueDate?: string
    }
  }
  const tipo = String(evento.event ?? '')
  const pagamento = evento.payment ?? {}
  const status = statusDoEvento(tipo)
  if (!status) return responder({ ok: true, ignorado: tipo })

  const filtros: string[] = []
  if (pagamento.externalReference) filtros.push(`empresa_id=eq.${pagamento.externalReference}`)
  if (pagamento.subscription) filtros.push(`asaas_assinatura_id=eq.${pagamento.subscription}`)
  if (pagamento.customer) filtros.push(`asaas_cliente_id=eq.${pagamento.customer}`)

  let alvoId: string | null = null
  for (const filtro of filtros) {
    const linhas = (await (
      await rest(`/assinaturas?select=id&${filtro}&limit=1`)
    ).json()) as { id: string }[]
    if (linhas?.length) {
      alvoId = linhas[0].id
      break
    }
  }
  if (!alvoId) return responder({ ok: true, aviso: `Sem licença para ${tipo}` })

  const campos: Record<string, unknown> = {
    status,
    origem: 'asaas',
    modo: 'mensal',
    atualizado_em: new Date().toISOString(),
    observacao: status === 'ativa' ? `Pagamento confirmado (${tipo})` : `Asaas: ${tipo}`
  }
  if (status === 'ativa') {
    campos.vence_em = vencimento(pagamento.dueDate)
    campos.inicio_em = new Date().toISOString().slice(0, 10)
  }

  const resposta = await rest(`/assinaturas?id=eq.${alvoId}`, {
    method: 'PATCH',
    body: JSON.stringify(campos)
  })
  if (!resposta.ok) {
    return responder({ ok: false, erro: await resposta.text() }, 500)
  }
  return responder({ ok: true, status, evento: tipo })
})

/**
 * Edge Function: asaas-checkout (sem dependências — só fetch).
 * Cria/reaproveita o cliente no Asaas, cria a assinatura mensal de R$ 100,00 e
 * devolve o link da 1ª cobrança. A chave do Asaas fica só nos segredos.
 */
const ASAAS = 'https://api.asaas.com/v3'
const VALOR_MENSAL = 100
const FORMAS = ['PIX', 'BOLETO', 'CREDIT_CARD']

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? ''
const SERVICO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
const ANON = Deno.env.get('SUPABASE_ANON_KEY') ?? ''
const CHAVE_ASAAS = Deno.env.get('ASAAS_API_KEY') ?? ''

const responder = (dados: unknown, status = 200): Response =>
  new Response(JSON.stringify(dados), { status, headers: { 'Content-Type': 'application/json' } })

async function rest(caminho: string, opcoes: RequestInit = {}): Promise<Response> {
  return fetch(`${SUPABASE_URL}/rest/v1${caminho}`, {
    ...opcoes,
    headers: {
      apikey: SERVICO,
      Authorization: `Bearer ${SERVICO}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
      ...(opcoes.headers ?? {})
    }
  })
}

interface RespostaAsaas {
  ok: boolean
  erro: string | null
  dados: Record<string, unknown> | null
}

async function asaas(
  caminho: string,
  metodo: 'GET' | 'POST' = 'GET',
  corpo?: unknown
): Promise<RespostaAsaas> {
  const resposta = await fetch(`${ASAAS}${caminho}`, {
    method: metodo,
    headers: { access_token: CHAVE_ASAAS, 'Content-Type': 'application/json' },
    body: corpo ? JSON.stringify(corpo) : undefined
  })
  const texto = await resposta.text()
  let dados: Record<string, unknown> | null = null
  try {
    dados = texto ? JSON.parse(texto) : null
  } catch {
    dados = { texto }
  }
  const erro = resposta.ok
    ? null
    : ((dados?.errors as { description?: string }[] | undefined)?.[0]?.description ??
      `Asaas respondeu ${resposta.status}`)
  return { ok: resposta.ok, erro, dados }
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return responder({ erro: 'Use POST.' }, 405)
  if (!CHAVE_ASAAS || !SERVICO) return responder({ erro: 'Segredos não configurados.' }, 500)

  const autorizacao = req.headers.get('Authorization') ?? ''
  const usuarioResposta = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: ANON, Authorization: autorizacao }
  })
  if (!usuarioResposta.ok) return responder({ erro: 'Sessão expirada. Entre novamente.' }, 401)
  const usuario = (await usuarioResposta.json()) as { id?: string; email?: string }

  const corpo = (await req.json().catch(() => ({}))) as {
    cpfCnpj?: string
    formaPagamento?: string
    nome?: string
  }
  const cpfCnpj = String(corpo.cpfCnpj ?? '').replace(/\D/g, '')
  const formaPagamento = FORMAS.includes(String(corpo.formaPagamento))
    ? String(corpo.formaPagamento)
    : 'PIX'
  if (cpfCnpj.length !== 11 && cpfCnpj.length !== 14) {
    return responder({ erro: 'Informe um CPF (11 dígitos) ou CNPJ (14 dígitos) válido.' }, 400)
  }

  const perfis = (await (
    await rest(`/perfis?select=id,nome,email,empresa_id&id=eq.${usuario.id}`)
  ).json()) as { nome?: string; email?: string; empresa_id?: string }[]
  const perfil = perfis?.[0]
  if (!perfil?.empresa_id) {
    return responder({ erro: 'Conta sem empresa vinculada. Fale com o suporte.' }, 400)
  }

  const nome = String(corpo.nome ?? perfil.nome ?? usuario.email ?? 'Cliente').slice(0, 60)

  const busca = (await (await asaas(`/customers?cpfCnpj=${cpfCnpj}`)).dados) as {
    data?: { id: string }[]
  } | null
  let clienteId = busca?.data?.[0]?.id ?? null
  if (!clienteId) {
    const criado = await asaas('/customers', 'POST', {
      name: nome,
      email: perfil.email ?? usuario.email,
      cpfCnpj,
      externalReference: perfil.empresa_id
    })
    clienteId = (criado.dados?.id as string) ?? null
    if (!clienteId) {
      return responder({ erro: `Não foi possível criar o cliente no Asaas: ${criado.erro}` }, 400)
    }
  }

  const hoje = new Date().toISOString().slice(0, 10)
  const assinatura = await asaas('/subscriptions', 'POST', {
    customer: clienteId,
    billingType: formaPagamento,
    value: VALOR_MENSAL,
    nextDueDate: hoje,
    cycle: 'MONTHLY',
    description: 'RH Delta Gás — Escalas 5x2 (mensal)',
    externalReference: perfil.empresa_id
  })
  const assinaturaId = (assinatura.dados?.id as string) ?? null
  if (!assinaturaId) {
    return responder({ erro: `Não foi possível criar a assinatura: ${assinatura.erro}` }, 400)
  }

  const cobrancas = await asaas(`/subscriptions/${assinaturaId}/payments`)
  const lista = cobrancas.dados?.data as { invoiceUrl?: string; bankSlipUrl?: string }[] | undefined
  const link = lista?.[0]?.invoiceUrl ?? lista?.[0]?.bankSlipUrl ?? null

  await rest(`/assinaturas?empresa_id=eq.${perfil.empresa_id}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({
      asaas_cliente_id: clienteId,
      asaas_assinatura_id: assinaturaId,
      origem: 'asaas',
      modo: 'mensal',
      status: 'pendente',
      valor_centavos: VALOR_MENSAL * 100,
      atualizado_em: new Date().toISOString()
    })
  })

  return responder({
    ok: true,
    url: link,
    assinaturaId,
    aviso: link
      ? 'Abra o link para pagar. O acesso é liberado automaticamente após a confirmação.'
      : 'Assinatura criada. O Asaas enviará a cobrança por e-mail.'
  })
})

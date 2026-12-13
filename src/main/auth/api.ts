/**
 * Fase 9A — cliente do Supabase feito só com `fetch` (sem bibliotecas novas).
 * O `fetch` é injetável para os testes automatizados rodarem sem internet.
 */
import type { ConfiguracaoSupabase, DadosCadastro } from '../../preload/tipos'
import { erroDeRede, mensagemDoCorpo } from './erros'

export type RespostaApi<T> =
  { ok: true; dados: T } | { ok: false; erro: string; semInternet: boolean }

export interface SessaoApi {
  accessToken: string
  refreshToken: string
  expiraEm: string | null
  usuario: { id: string; email: string; nome: string | null }
}

export interface PerfilApi {
  papel?: string | null
  empresa_id?: string | null
  nome?: string | null
}

type FetchLike = typeof fetch

function cabecalhos(config: ConfiguracaoSupabase, token?: string): Record<string, string> {
  return {
    apikey: config.anonKey,
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token ?? config.anonKey}`
  }
}

function emIso(expiraEmSegundos: unknown, expiraEmEpoch: unknown): string | null {
  if (typeof expiraEmEpoch === 'number' && expiraEmEpoch > 0) {
    return new Date(expiraEmEpoch * 1000).toISOString()
  }
  if (typeof expiraEmSegundos === 'number' && expiraEmSegundos > 0) {
    return new Date(Date.now() + expiraEmSegundos * 1000).toISOString()
  }
  return null
}

interface RespostaToken {
  access_token?: string
  refresh_token?: string
  expires_in?: number
  expires_at?: number
  user?: {
    id?: string
    email?: string
    user_metadata?: { nome?: string; name?: string } | null
  }
}

function sessaoDaResposta(corpo: RespostaToken): SessaoApi | null {
  if (!corpo?.access_token || !corpo?.user?.id) return null
  const meta = corpo.user.user_metadata ?? {}
  return {
    accessToken: corpo.access_token,
    refreshToken: corpo.refresh_token ?? '',
    expiraEm: emIso(corpo.expires_in, corpo.expires_at),
    usuario: {
      id: corpo.user.id,
      email: corpo.user.email ?? '',
      nome: meta.nome ?? meta.name ?? null
    }
  }
}

/* ------------------------------- requisições ------------------------------- */

interface Requisicao {
  url: string
  metodo: 'GET' | 'POST'
  cabecalhos: Record<string, string>
  corpo?: unknown
}

async function pedir(
  requisicao: Requisicao,
  fetchImpl: FetchLike
): Promise<RespostaApi<{ status: number; corpo: unknown }>> {
  try {
    const resposta = await fetchImpl(requisicao.url, {
      method: requisicao.metodo,
      headers: requisicao.cabecalhos,
      body: requisicao.corpo === undefined ? undefined : JSON.stringify(requisicao.corpo)
    })
    const texto = await resposta.text()
    let corpo: unknown = null
    try {
      corpo = texto ? JSON.parse(texto) : null
    } catch {
      corpo = texto
    }

    if (!resposta.ok) {
      return { ok: false, erro: mensagemDoCorpo(corpo, resposta.status), semInternet: false }
    }
    return { ok: true, dados: { status: resposta.status, corpo } }
  } catch (erro) {
    const rede = erroDeRede(erro)
    return {
      ok: false,
      erro: rede
        ? 'Sem conexão com a internet. Verifique a rede e tente novamente.'
        : erro instanceof Error
          ? erro.message
          : 'Falha inesperada ao falar com o servidor.',
      semInternet: rede
    }
  }
}

/* --------------------------------- ações --------------------------------- */

/** Login com e-mail e senha. */
export async function entrar(
  config: ConfiguracaoSupabase,
  email: string,
  senha: string,
  fetchImpl: FetchLike = fetch
): Promise<RespostaApi<SessaoApi>> {
  const resposta = await pedir(
    {
      url: `${config.url}/auth/v1/token?grant_type=password`,
      metodo: 'POST',
      cabecalhos: cabecalhos(config),
      corpo: { email: email.trim(), password: senha }
    },
    fetchImpl
  )
  if (!resposta.ok) return resposta

  const sessao = sessaoDaResposta(resposta.dados.corpo as RespostaToken)
  if (!sessao) {
    return { ok: false, erro: 'O servidor não devolveu uma sessão válida.', semInternet: false }
  }
  return { ok: true, dados: sessao }
}

/** Cria a conta. Quando o projeto exige confirmação de e-mail não há sessão ainda. */
export async function cadastrar(
  config: ConfiguracaoSupabase,
  dados: DadosCadastro,
  fetchImpl: FetchLike = fetch
): Promise<RespostaApi<{ sessao: SessaoApi | null; aviso: string | null }>> {
  const resposta = await pedir(
    {
      url: `${config.url}/auth/v1/signup`,
      metodo: 'POST',
      cabecalhos: cabecalhos(config),
      corpo: { email: dados.email.trim(), password: dados.senha, data: { nome: dados.nome.trim() } }
    },
    fetchImpl
  )
  if (!resposta.ok) return resposta

  const sessao = sessaoDaResposta(resposta.dados.corpo as RespostaToken)
  return {
    ok: true,
    dados: {
      sessao,
      aviso: sessao ? null : 'Conta criada! Confirme o e-mail que enviamos para poder entrar.'
    }
  }
}

/** Renova o token usando o `refresh_token` guardado. */
export async function renovar(
  config: ConfiguracaoSupabase,
  refreshToken: string,
  fetchImpl: FetchLike = fetch
): Promise<RespostaApi<SessaoApi>> {
  const resposta = await pedir(
    {
      url: `${config.url}/auth/v1/token?grant_type=refresh_token`,
      metodo: 'POST',
      cabecalhos: cabecalhos(config),
      corpo: { refresh_token: refreshToken }
    },
    fetchImpl
  )
  if (!resposta.ok) return resposta

  const sessao = sessaoDaResposta(resposta.dados.corpo as RespostaToken)
  if (!sessao) return { ok: false, erro: 'Sessão expirada. Entre novamente.', semInternet: false }
  return { ok: true, dados: sessao }
}

/** Lê o perfil (papel e empresa) da tabela `perfis`; `null` quando não existe. */
export async function buscarPerfil(
  config: ConfiguracaoSupabase,
  accessToken: string,
  usuarioId: string,
  fetchImpl: FetchLike = fetch
): Promise<PerfilApi | null> {
  const url =
    `${config.url}/rest/v1/perfis?id=eq.${encodeURIComponent(usuarioId)}` +
    '&select=papel,empresa_id,nome&limit=1'
  const resposta = await pedir(
    { url, metodo: 'GET', cabecalhos: cabecalhos(config, accessToken) },
    fetchImpl
  )
  if (!resposta.ok) return null
  const linhas = resposta.dados.corpo as PerfilApi[] | null
  return Array.isArray(linhas) && linhas.length ? linhas[0] : null
}

/* ------------------------- Fase 9B: licença/assinatura -------------------- */

export interface AssinaturaApi {
  modo: string | null
  status: string | null
  vence_em: string | null
  dias_restantes: number | null
  valor_centavos: number | null
  inicio_em: string | null
}

/**
 * Chama a função `minha_assinatura()` do banco (RPC) — devolve o modo
 * (teste/mensal), o status efetivo e quantos dias faltam.
 */
export async function buscarAssinatura(
  config: ConfiguracaoSupabase,
  accessToken: string,
  fetchImpl: FetchLike = fetch
): Promise<RespostaApi<AssinaturaApi | null>> {
  const resposta = await pedir(
    {
      url: `${config.url}/rest/v1/rpc/minha_assinatura`,
      metodo: 'POST',
      cabecalhos: cabecalhos(config, accessToken),
      corpo: {}
    },
    fetchImpl
  )
  if (!resposta.ok) return resposta

  const corpo = resposta.dados.corpo as AssinaturaApi | AssinaturaApi[] | null
  const linha = Array.isArray(corpo) ? (corpo[0] ?? null) : corpo
  return { ok: true, dados: linha ?? null }
}

/* ------------------- Fase 9D: chamadas de administrador ------------------- */

async function chamarRpc(
  config: ConfiguracaoSupabase,
  accessToken: string,
  funcao: string,
  corpo: Record<string, unknown>,
  fetchImpl: FetchLike
): Promise<RespostaApi<unknown>> {
  const resposta = await pedir(
    {
      url: `${config.url}/rest/v1/rpc/${funcao}`,
      metodo: 'POST',
      cabecalhos: cabecalhos(config, accessToken),
      corpo
    },
    fetchImpl
  )
  return resposta.ok ? { ok: true, dados: resposta.dados.corpo } : resposta
}

export async function adminListarUsuarios(
  config: ConfiguracaoSupabase,
  accessToken: string,
  fetchImpl: FetchLike = fetch
): Promise<RespostaApi<unknown>> {
  return chamarRpc(config, accessToken, 'usuarios_admin', {}, fetchImpl)
}

export async function adminConcederDias(
  config: ConfiguracaoSupabase,
  accessToken: string,
  email: string,
  dias: number,
  modo: string,
  observacao: string | null,
  fetchImpl: FetchLike = fetch
): Promise<RespostaApi<unknown>> {
  return chamarRpc(
    config,
    accessToken,
    'admin_conceder_dias',
    { p_email: email, p_dias: dias, p_modo: modo, p_observacao: observacao },
    fetchImpl
  )
}

export async function adminResetarSenha(
  config: ConfiguracaoSupabase,
  accessToken: string,
  email: string,
  novaSenha: string,
  fetchImpl: FetchLike = fetch
): Promise<RespostaApi<unknown>> {
  return chamarRpc(
    config,
    accessToken,
    'admin_resetar_senha',
    { p_email: email, p_nova: novaSenha },
    fetchImpl
  )
}

export async function adminDefinirStatus(
  config: ConfiguracaoSupabase,
  accessToken: string,
  email: string,
  status: string,
  fetchImpl: FetchLike = fetch
): Promise<RespostaApi<unknown>> {
  return chamarRpc(
    config,
    accessToken,
    'admin_definir_status',
    { p_email: email, p_status: status },
    fetchImpl
  )
}

/* --------------------- Fase 9C: checkout no Asaas ------------------------- */

/**
 * Chama a Edge Function `asaas-checkout` (ela guarda a chave do Asaas) e devolve
 * o link de pagamento da primeira cobrança.
 */
export async function criarAssinatura(
  config: ConfiguracaoSupabase,
  accessToken: string,
  dados: { cpfCnpj: string; formaPagamento: string; nome?: string | null },
  fetchImpl: FetchLike = fetch
): Promise<RespostaApi<{ url: string | null; aviso: string | null }>> {
  const resposta = await pedir(
    {
      url: `${config.url}/functions/v1/asaas-checkout`,
      metodo: 'POST',
      cabecalhos: cabecalhos(config, accessToken),
      corpo: dados
    },
    fetchImpl
  )
  if (!resposta.ok) return resposta

  const corpo = resposta.dados.corpo as { url?: string | null; aviso?: string | null } | null
  return { ok: true, dados: { url: corpo?.url ?? null, aviso: corpo?.aviso ?? null } }
}

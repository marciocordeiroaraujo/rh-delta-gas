/**
 * Fase 9A — serviço de login/sessão consumido pelos canais IPC.
 * Modelo escolhido: **sempre online** — a cada abertura a sessão salva é
 * revalidada no servidor; sem internet o app não entra (mostra aviso e botão
 * “Tentar novamente”).
 */
import { shell } from 'electron'
import type {
  AssinarAssinatura,
  AssinaturaResumo,
  ConcederDiasAdmin,
  ConfiguracaoSupabase,
  CredenciaisLogin,
  DadosCadastro,
  DefinirStatusAdmin,
  EstadoAuth,
  ResetarSenhaAdmin,
  RespostaAdmin,
  RespostaAssinar,
  ResultadoAuth,
  UsuarioAdmin,
  UsuarioSessao
} from '../../preload/tipos'
import {
  adminConcederDias as adminConcederDiasApi,
  adminDefinirStatus as adminDefinirStatusApi,
  adminListarUsuarios,
  adminResetarSenha as adminResetarSenhaApi,
  buscarAssinatura,
  buscarPerfil,
  cadastrar as cadastrarApi,
  criarAssinatura,
  entrar as entrarApi,
  renovar
} from './api'
import type { AssinaturaApi, PerfilApi, SessaoApi } from './api'
import { lerConfig, gravarConfig } from './config'
import { gravarSessao, lerSessao, limparSessao } from './sessao'

/** Status que liberam o uso do app (`cancelada`/`vencida`/`pendente` bloqueiam). */
const STATUS_LIBERADOS = ['teste', 'ativa']

function estadoVazio(configurado: boolean, extras: Partial<EstadoAuth> = {}): EstadoAuth {
  return {
    configurado,
    autenticado: false,
    usuario: null,
    expiraEm: null,
    erro: null,
    semInternet: false,
    assinatura: null,
    acessoLiberado: false,
    ...extras
  }
}

/** Converte a resposta do banco (snake_case) no resumo usado pela interface. */
function montarAssinatura(dados: AssinaturaApi | null): AssinaturaResumo | null {
  if (!dados) return null
  const modo = dados.modo === 'teste' ? 'teste' : 'mensal'
  const status = (
    ['pendente', 'teste', 'ativa', 'vencida', 'cancelada'].includes(String(dados.status))
      ? String(dados.status)
      : 'pendente'
  ) as AssinaturaResumo['status']
  return {
    modo,
    status,
    venceEm: dados.vence_em ?? null,
    diasRestantes: Math.max(0, Number(dados.dias_restantes ?? 0)),
    valorCentavos: Number(dados.valor_centavos ?? 10000),
    inicioEm: dados.inicio_em ?? null
  }
}

function montarUsuario(
  config: ConfiguracaoSupabase,
  base: SessaoApi['usuario'],
  perfil: PerfilApi | null
): UsuarioSessao {
  const emailAdmin = (config.adminEmail ?? '').trim().toLowerCase()
  const ehAdmin =
    perfil?.papel === 'admin' || (Boolean(emailAdmin) && base.email.toLowerCase() === emailAdmin)
  return {
    id: base.id,
    email: base.email,
    nome: perfil?.nome ?? base.nome,
    papel: ehAdmin ? 'admin' : 'usuario',
    empresaId: perfil?.empresa_id ?? null
  }
}

/** Grava a sessão (com perfil + licença já resolvidos) e devolve o estado pronto. */
async function concluirSessao(
  config: ConfiguracaoSupabase,
  sessao: SessaoApi,
  aviso: string | null
): Promise<ResultadoAuth> {
  const perfil = await buscarPerfil(config, sessao.accessToken, sessao.usuario.id)
  const usuario = montarUsuario(config, sessao.usuario, perfil)

  // Licença: lida no servidor a cada entrada ("sempre online").
  const respostaAssinatura = await buscarAssinatura(config, sessao.accessToken)
  const assinatura = montarAssinatura(respostaAssinatura.ok ? respostaAssinatura.dados : null)
  const admin = usuario.papel === 'admin'
  const acessoLiberado = admin || STATUS_LIBERADOS.includes(assinatura?.status ?? 'pendente')

  gravarSessao({
    accessToken: sessao.accessToken,
    refreshToken: sessao.refreshToken,
    expiraEm: sessao.expiraEm,
    usuario,
    assinatura
  })

  return {
    estado: {
      configurado: true,
      autenticado: true,
      usuario,
      expiraEm: sessao.expiraEm,
      erro: null,
      semInternet: false,
      assinatura,
      acessoLiberado
    },
    aviso
  }
}

/** Estado atual: revalida a sessão salva no servidor (sempre online). */
export async function estadoAuth(): Promise<EstadoAuth> {
  const config = lerConfig()
  if (!config) return estadoVazio(false)

  const salva = lerSessao()
  if (!salva) return estadoVazio(true)

  const resposta = await renovar(config, salva.refreshToken)
  if (!resposta.ok) {
    if (resposta.semInternet) {
      // Sessão existe, mas sem internet não dá para validar: mantém o arquivo e bloqueia.
      return estadoVazio(true, { erro: resposta.erro, semInternet: true })
    }
    limparSessao()
    return estadoVazio(true, { erro: resposta.erro })
  }

  const sessao: SessaoApi = {
    ...resposta.dados,
    refreshToken: resposta.dados.refreshToken || salva.refreshToken
  }
  const resultado = await concluirSessao(config, sessao, null)
  return resultado.estado
}

/**
 * Revalidação silenciosa durante o uso (chamada de tempos em tempos):
 *  • licença vencida/bloqueada → o estado volta bloqueado (o app sai do sistema);
 *  • sessão revogada → desloga;
 *  • falta de internet → **mantém** o usuário logado com a última licença conhecida
 *    (não expulsa ninguém por oscilação de rede).
 */
export async function revalidar(): Promise<EstadoAuth> {
  const config = lerConfig()
  if (!config) return estadoVazio(false)

  const salva = lerSessao()
  if (!salva) return estadoVazio(true)

  const resposta = await renovar(config, salva.refreshToken)
  if (!resposta.ok) {
    if (resposta.semInternet) {
      return {
        configurado: true,
        autenticado: true,
        usuario: salva.usuario,
        expiraEm: salva.expiraEm,
        erro: null,
        semInternet: true,
        assinatura: salva.assinatura ?? null,
        acessoLiberado:
          salva.usuario.papel === 'admin' ||
          STATUS_LIBERADOS.includes(salva.assinatura?.status ?? 'pendente')
      }
    }
    limparSessao()
    return estadoVazio(true, { erro: resposta.erro })
  }

  const sessao: SessaoApi = {
    ...resposta.dados,
    refreshToken: resposta.dados.refreshToken || salva.refreshToken
  }
  const resultado = await concluirSessao(config, sessao, null)
  return resultado.estado
}

/** Login com e-mail e senha. */
export async function entrar(credenciais: CredenciaisLogin): Promise<ResultadoAuth> {
  const config = lerConfig()
  if (!config) {
    return {
      estado: estadoVazio(false, {
        erro: 'O app ainda não foi configurado com o servidor (Supabase).'
      })
    }
  }

  const email = (credenciais?.email ?? '').trim()
  const senha = credenciais?.senha ?? ''
  if (!email || !senha) {
    return { estado: estadoVazio(true, { erro: 'Informe e-mail e senha.' }) }
  }

  const resposta = await entrarApi(config, email, senha)
  if (!resposta.ok) {
    return { estado: estadoVazio(true, { erro: resposta.erro, semInternet: resposta.semInternet }) }
  }
  return concluirSessao(config, resposta.dados, null)
}

/** Cria a conta do usuário (assinatura é tratada na Fase 9B). */
export async function cadastrar(dados: DadosCadastro): Promise<ResultadoAuth> {
  const config = lerConfig()
  if (!config) {
    return {
      estado: estadoVazio(false, {
        erro: 'O app ainda não foi configurado com o servidor (Supabase).'
      })
    }
  }

  const nome = (dados?.nome ?? '').trim()
  const email = (dados?.email ?? '').trim()
  const senha = dados?.senha ?? ''
  if (nome.length < 2) return { estado: estadoVazio(true, { erro: 'Informe o seu nome.' }) }
  if (!email || !senha) {
    return { estado: estadoVazio(true, { erro: 'Informe e-mail e senha.' }) }
  }
  if (senha.length < 6) {
    return { estado: estadoVazio(true, { erro: 'A senha precisa ter pelo menos 6 caracteres.' }) }
  }

  const resposta = await cadastrarApi(config, { nome, email, senha })
  if (!resposta.ok) {
    return { estado: estadoVazio(true, { erro: resposta.erro, semInternet: resposta.semInternet }) }
  }
  if (!resposta.dados.sessao) {
    return { estado: estadoVazio(true), aviso: resposta.dados.aviso }
  }
  return concluirSessao(config, resposta.dados.sessao, resposta.dados.aviso)
}

/** Encerra a sessão local. */
export function sair(): EstadoAuth {
  limparSessao()
  return estadoVazio(Boolean(lerConfig()))
}

/** Aponta o app para um projeto Supabase (usado quando eu aplicar as chaves). */
export function configurar(config: ConfiguracaoSupabase): EstadoAuth {
  gravarConfig(config)
  limparSessao()
  return estadoVazio(true)
}

export function configAtual(): ConfiguracaoSupabase | null {
  return lerConfig()
}

/* ------------------------- Fase 9D: administração ------------------------- */

interface LinhaAdminApi {
  usuario_id: string
  nome: string | null
  email: string | null
  papel: string
  empresa: string | null
  empresa_id: string | null
  modo: string | null
  status: string | null
  vence_em: string | null
  dias_restantes: number | null
}

function mapearAdmin(linha: LinhaAdminApi): UsuarioAdmin {
  return {
    usuarioId: linha.usuario_id,
    nome: linha.nome,
    email: linha.email,
    papel: linha.papel ?? 'usuario',
    empresa: linha.empresa,
    empresaId: linha.empresa_id,
    modo: linha.modo,
    status: linha.status,
    venceEm: linha.vence_em,
    diasRestantes: Math.max(0, Number(linha.dias_restantes ?? 0))
  }
}

/** Só administrador logado pode usar as ações abaixo (o banco também confere). */
function sessaoDeAdmin(): { config: ConfiguracaoSupabase; token: string } | null {
  const config = lerConfig()
  const salva = lerSessao()
  if (!config || !salva) return null
  if (salva.usuario.papel !== 'admin') return null
  return { config, token: salva.accessToken }
}

const SEM_PERMISSAO: RespostaAdmin<never> = {
  ok: false,
  erro: 'Somente o administrador pode fazer esta ação.'
}

export async function adminListar(): Promise<RespostaAdmin<UsuarioAdmin[]>> {
  const sessao = sessaoDeAdmin()
  if (!sessao) return SEM_PERMISSAO

  const resposta = await adminListarUsuarios(sessao.config, sessao.token)
  if (!resposta.ok) return { ok: false, erro: resposta.erro }

  const linhas = Array.isArray(resposta.dados) ? (resposta.dados as LinhaAdminApi[]) : []
  return { ok: true, dados: linhas.map(mapearAdmin) }
}

export async function adminConcederDias(dados: ConcederDiasAdmin): Promise<RespostaAdmin<null>> {
  const sessao = sessaoDeAdmin()
  if (!sessao) return SEM_PERMISSAO

  const email = (dados?.email ?? '').trim()
  const dias = Math.round(Number(dados?.dias))
  if (!email) return { ok: false, erro: 'Escolha a conta que vai receber os dias.' }
  if (!Number.isFinite(dias) || dias < 1) {
    return { ok: false, erro: 'Informe quantos dias liberar (mínimo 1).' }
  }

  const resposta = await adminConcederDiasApi(
    sessao.config,
    sessao.token,
    email,
    dias,
    dados?.modo === 'teste' ? 'teste' : 'mensal',
    dados?.observacao?.trim() || null
  )
  if (!resposta.ok) return { ok: false, erro: resposta.erro }
  return { ok: true }
}

export async function adminResetarSenha(dados: ResetarSenhaAdmin): Promise<RespostaAdmin<null>> {
  const sessao = sessaoDeAdmin()
  if (!sessao) return SEM_PERMISSAO

  const email = (dados?.email ?? '').trim()
  const novaSenha = dados?.novaSenha ?? ''
  if (!email) return { ok: false, erro: 'Escolha a conta que vai ter a senha trocada.' }
  if (novaSenha.length < 6) {
    return { ok: false, erro: 'A nova senha precisa ter pelo menos 6 caracteres.' }
  }

  const resposta = await adminResetarSenhaApi(sessao.config, sessao.token, email, novaSenha)
  if (!resposta.ok) return { ok: false, erro: resposta.erro }
  return { ok: true }
}

export async function adminDefinirStatus(dados: DefinirStatusAdmin): Promise<RespostaAdmin<null>> {
  const sessao = sessaoDeAdmin()
  if (!sessao) return SEM_PERMISSAO

  const email = (dados?.email ?? '').trim()
  if (!email) return { ok: false, erro: 'Escolha a conta que vai mudar de status.' }

  const resposta = await adminDefinirStatusApi(
    sessao.config,
    sessao.token,
    email,
    dados?.status ?? 'pendente'
  )
  if (!resposta.ok) return { ok: false, erro: resposta.erro }
  return { ok: true }
}

/* --------------------- Fase 9C: assinar pelo Asaas ------------------------ */

/** Qualquer usuário logado pode assinar; o link de pagamento abre no navegador. */
export async function assinarAssinatura(dados: AssinarAssinatura): Promise<RespostaAssinar> {
  const config = lerConfig()
  const salva = lerSessao()
  if (!config || !salva) return { ok: false, erro: 'Sessão expirada. Entre novamente.' }

  const cpfCnpj = (dados?.cpfCnpj ?? '').replace(/\D/g, '')
  if (cpfCnpj.length !== 11 && cpfCnpj.length !== 14) {
    return { ok: false, erro: 'Informe um CPF (11 dígitos) ou CNPJ (14 dígitos) válido.' }
  }

  const resposta = await criarAssinatura(config, salva.accessToken, {
    cpfCnpj,
    formaPagamento: dados?.formaPagamento ?? 'PIX',
    nome: dados?.nome ?? salva.usuario.nome
  })
  if (!resposta.ok) return { ok: false, erro: resposta.erro }

  const link = resposta.dados.url
  if (!link) return { ok: true, url: null, aviso: resposta.dados.aviso }

  const falha = await shell.openExternal(link).then(
    () => null,
    (e: unknown) => (e instanceof Error ? e.message : String(e))
  )
  return {
    ok: true,
    url: link,
    aviso: falha
      ? `Abra este link no navegador para pagar: ${link}`
      : 'Abrimos o pagamento no seu navegador. Depois de pagar, clique em “Verificar novamente”.'
  }
}

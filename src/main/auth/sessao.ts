/**
 * Fase 9A — guarda a sessão do usuário entre aberturas do app.
 * Com `safeStorage` disponível os tokens ficam cifrados pelo Windows; sem ele,
 * grava em texto simples e avisa (a revalidação online continua sendo a regra).
 */
import { app, safeStorage } from 'electron'
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'fs'
import { dirname, join } from 'path'
import type { AssinaturaResumo, UsuarioSessao } from '../../preload/tipos'

export interface SessaoSalva {
  accessToken: string
  refreshToken: string
  expiraEm: string | null
  usuario: UsuarioSessao
  /** Última licença conhecida (mantém o selo/dias se a rede cair). */
  assinatura?: AssinaturaResumo | null
}

interface ArquivoSessao {
  cifrado: boolean
  conteudo: string
}

function caminhoArquivo(): string {
  return join(app.getPath('userData'), 'sessao.json')
}

export function lerSessao(): SessaoSalva | null {
  const arquivo = caminhoArquivo()
  if (!existsSync(arquivo)) return null
  try {
    const bruto = JSON.parse(readFileSync(arquivo, 'utf8')) as ArquivoSessao
    const json = bruto.cifrado
      ? safeStorage.decryptString(Buffer.from(bruto.conteudo, 'base64'))
      : bruto.conteudo
    const sessao = JSON.parse(json) as SessaoSalva
    return sessao?.accessToken ? sessao : null
  } catch {
    return null
  }
}

export function gravarSessao(sessao: SessaoSalva): void {
  const json = JSON.stringify(sessao)
  const podeCifrar = safeStorage.isEncryptionAvailable()
  const dados: ArquivoSessao = podeCifrar
    ? { cifrado: true, conteudo: safeStorage.encryptString(json).toString('base64') }
    : { cifrado: false, conteudo: json }

  const arquivo = caminhoArquivo()
  mkdirSync(dirname(arquivo), { recursive: true })
  writeFileSync(arquivo, JSON.stringify(dados), 'utf8')
}

export function limparSessao(): void {
  const arquivo = caminhoArquivo()
  if (existsSync(arquivo)) unlinkSync(arquivo)
}

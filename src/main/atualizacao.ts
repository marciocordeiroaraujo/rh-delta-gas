/**
 * Fase 10 — atualização do aplicativo pelo GitHub Releases.
 *
 * O GitHub guarda um arquivo `latest.json` em cada release, com a versão nova,
 * as notas e os links dos executáveis. O app compara com a própria versão; se
 * houver novidade, aparece um botão no cabeçalho.
 *
 * Segurança dos dados: o banco do cliente fica em `%APPDATA%\rh-delta-gas`
 * (fora da pasta do programa) e **nunca** é tocado pela atualização. Antes de
 * instalar, ainda fazemos uma **cópia de segurança** do banco.
 */
import { app, BrowserWindow, shell } from 'electron'
import { spawn } from 'child_process'
import { createHash } from 'crypto'
import {
  copyFileSync,
  createReadStream,
  createWriteStream,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  unlinkSync,
  writeFileSync
} from 'fs'
import { basename, dirname, join } from 'path'
import { salvar as salvarBanco } from './database'

/** Repositório das atualizações (conta do GitHub que hospeda o app e as versões). */
const REPO_PADRAO = 'marciocordeiroaraujo/rh-delta-gas'

export type FaseAtualizacao =
  | 'ocioso'
  | 'verificando'
  | 'disponivel'
  | 'baixando'
  | 'baixado'
  | 'erro'

export interface EstadoAtualizacao {
  fase: FaseAtualizacao
  versaoAtual: string
  versaoNova: string | null
  notas: string | null
  /** 0 a 100 durante o download. */
  progresso: number
  /** Verdadeiro no executável portátil (o programa é trocado em si mesmo). */
  portatil: boolean
  /** Verdadeiro quando só foi possível salvar o arquivo novo na pasta Downloads. */
  manual: boolean
  arquivoBaixado: string | null
  erro: string | null
}

interface ArquivoRelease {
  url?: string
  sha256?: string
  tamanho?: number
}

interface UltimaVersao {
  versao?: string
  notas?: string
  instalador?: ArquivoRelease
  portatil?: ArquivoRelease
}

let estado: EstadoAtualizacao = {
  fase: 'ocioso',
  versaoAtual: versaoDoApp(),
  versaoNova: null,
  notas: null,
  progresso: 0,
  portatil: Boolean(process.env.PORTABLE_EXECUTABLE_FILE),
  manual: false,
  arquivoBaixado: null,
  erro: null
}

/**
 * Versão do programa. No app instalado o Electron já devolve a versão do
 * package.json; em desenvolvimento (ou se algo faltar) lemos o package.json
 * ao lado do `out/`, para não confundir com a versão do próprio Electron.
 */
function versaoDoApp(): string {
  const doElectron = app.getVersion()
  if (app.isPackaged && doElectron !== process.versions.electron) return doElectron
  try {
    const pacote = JSON.parse(readFileSync(join(__dirname, '../../package.json'), 'utf8')) as {
      version?: string
    }
    if (pacote?.version) return String(pacote.version)
  } catch {
    /* segue com a versão informada pelo Electron */
  }
  return doElectron
}

let dadosRemotos: UltimaVersao | null = null

export function ehPortatil(): boolean {
  return Boolean(process.env.PORTABLE_EXECUTABLE_FILE)
}

/** Não empacotado (dev) não tem "instalação" para atualizar. */
function ehDesenvolvimento(): boolean {
  return !app.isPackaged
}

function urlDoManifesto(): string {
  const customizado = process.env.RH_UPDATE_URL?.trim()
  if (customizado) return customizado
  return `https://github.com/${REPO_PADRAO}/releases/latest/download/latest.json`
}

async function buscarJson<T>(url: string, cabecalhos?: Record<string, string>): Promise<T> {
  const resposta = await fetch(url, { cache: 'no-store', headers: cabecalhos })
  if (!resposta.ok) throw new Error(`resposta ${resposta.status}`)
  return (await resposta.json()) as T
}

interface AssetGitHub {
  name?: string
  url?: string
}

/**
 * Lê o manifesto da versão publicada.
 *
 * O endereço `releases/latest/download/latest.json` passa pela CDN do GitHub, que
 * pode devolver a versão anterior por vários minutos depois de uma publicação.
 * Por isso a primeira tentativa é pela **API** (sempre atual) e o endereço público
 * fica como reserva — assim ninguém fica preso a um manifesto velho.
 */
async function lerManifesto(): Promise<UltimaVersao> {
  const customizado = process.env.RH_UPDATE_URL?.trim()
  if (customizado) return buscarJson<UltimaVersao>(customizado)

  try {
    const cabecalhos = { Accept: 'application/vnd.github+json', 'User-Agent': 'RH-Delta-Gas' }
    const release = await buscarJson<{ assets?: AssetGitHub[] }>(
      `https://api.github.com/repos/${REPO_PADRAO}/releases/latest`,
      cabecalhos
    )
    const asset = (release.assets ?? []).find((item) => item.name === 'latest.json')
    if (!asset?.url) throw new Error('a publicação não tem o arquivo latest.json')
    const manifesto = await buscarJson<UltimaVersao>(asset.url, {
      Accept: 'application/octet-stream',
      'User-Agent': 'RH-Delta-Gas'
    })
    console.log('[atualizacao] manifesto lido pela API do GitHub (sem cache).')
    return manifesto
  } catch (erro) {
    console.warn('[atualizacao] API do GitHub não respondeu, tentando o endereço público:', erro)
    return buscarJson<UltimaVersao>(urlDoManifesto())
  }
}

function avisar(): void {
  BrowserWindow.getAllWindows().forEach((janela) => {
    if (!janela.isDestroyed()) janela.webContents.send('app:atualizacao', estado)
  })
}

function atualizar(parcial: Partial<EstadoAtualizacao>): EstadoAtualizacao {
  estado = { ...estado, ...parcial }
  avisar()
  return estado
}

/** Compara versões "1.2.3" (a > b → 1, iguais → 0, a < b → -1). */
export function compararVersoes(a: string, b: string): number {
  const partes = (v: string): number[] => v.split(/[.-]/).map((n) => Number(n) || 0)
  const x = partes(a)
  const y = partes(b)
  for (let i = 0; i < Math.max(x.length, y.length); i += 1) {
    const diferenca = (x[i] ?? 0) - (y[i] ?? 0)
    if (diferenca !== 0) return diferenca > 0 ? 1 : -1
  }
  return 0
}

export function estadoAtualizacao(): EstadoAtualizacao {
  return estado
}

/** Consulta o GitHub (silencioso: o manifesto é um JSON pequeno). */
export async function verificarAtualizacao(): Promise<EstadoAtualizacao> {
  if (ehDesenvolvimento() && !process.env.RH_UPDATE_URL) {
    return atualizar({ fase: 'ocioso', erro: null })
  }

  atualizar({ fase: 'verificando', erro: null })
  try {
    dadosRemotos = await lerManifesto()

    const nova = String(dadosRemotos.versao ?? '')
    if (!nova || compararVersoes(nova, estado.versaoAtual) <= 0) {
      return atualizar({ fase: 'ocioso', versaoNova: null, notas: null })
    }
    return atualizar({ fase: 'disponivel', versaoNova: nova, notas: dadosRemotos.notas ?? null })
  } catch (erro) {
    // Falha de rede na checagem não incomoda ninguém; só registra no console.
    console.warn('[atualizacao] verificação falhou:', erro)
    return atualizar({ fase: 'ocioso', erro: null })
  }
}

/** Cópia de segurança do banco (mantém as 3 últimas). */
export function backupDoBanco(): string | null {
  const pasta = app.getPath('userData')
  const banco = join(pasta, 'rh_banco.sqlite')
  if (!existsSync(banco)) return null

  const carimbo = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')
  const destino = join(pasta, `rh_banco-backup-${carimbo}.sqlite`)
  try {
    copyFileSync(banco, destino)
    readdirSync(pasta)
      .filter((nome) => nome.startsWith('rh_banco-backup-') && nome.endsWith('.sqlite'))
      .map((nome) => ({ nome, quando: statSync(join(pasta, nome)).mtimeMs }))
      .sort((a, b) => b.quando - a.quando)
      .slice(3)
      .forEach((antigo) => unlinkSync(join(pasta, antigo.nome)))
    return destino
  } catch (erro) {
    console.warn('[atualizacao] backup falhou:', erro)
    return null
  }
}

function sha256Arquivo(caminho: string): Promise<string> {
  return new Promise((resolver, rejeitar) => {
    const hash = createHash('sha256')
    const leitura = createReadStream(caminho)
    leitura.on('data', (pedaco) => hash.update(pedaco))
    leitura.on('end', () => resolver(hash.digest('hex')))
    leitura.on('error', rejeitar)
  })
}

/** Baixa o executável novo e deixa pronto para instalar. */
export async function baixarAtualizacao(): Promise<EstadoAtualizacao> {
  if (estado.fase !== 'disponivel' && estado.fase !== 'erro') return estado

  const escolhido = ehPortatil() ? dadosRemotos?.portatil : dadosRemotos?.instalador
  const url = escolhido?.url
  if (!url) {
    return atualizar({ fase: 'erro', erro: 'Esta versão não tem arquivo para este tipo de instalação.' })
  }

  const pasta = join(app.getPath('temp'), 'rh-delta-gas-update')
  mkdirSync(pasta, { recursive: true })
  const destino = join(pasta, url.split('/').pop() ?? 'atualizacao.exe')

  atualizar({ fase: 'baixando', progresso: 0, erro: null })
  try {
    const resposta = await fetch(url)
    if (!resposta.ok || !resposta.body) throw new Error(`Download falhou (${resposta.status})`)
    const total = Number(resposta.headers.get('content-length') ?? escolhido?.tamanho ?? 0)
    const arquivo = createWriteStream(destino)
    let baixado = 0

    for await (const pedaco of resposta.body as unknown as AsyncIterable<Uint8Array>) {
      arquivo.write(Buffer.from(pedaco))
      baixado += pedaco.byteLength
      if (total) atualizar({ progresso: Math.min(99, Math.round((baixado / total) * 100)) })
    }
    await new Promise((resolver) => arquivo.end(resolver))

    if (escolhido?.sha256) {
      const conferido = await sha256Arquivo(destino)
      if (conferido.toLowerCase() !== escolhido.sha256.toLowerCase()) {
        unlinkSync(destino)
        throw new Error('O arquivo baixado veio corrompido. Tente novamente.')
      }
    }

    return atualizar({ fase: 'baixado', progresso: 100, arquivoBaixado: destino })
  } catch (erro) {
    return atualizar({
      fase: 'erro',
      erro: erro instanceof Error ? erro.message : String(erro)
    })
  }
}

/** Grava o banco e guarda uma cópia antes de mexer no programa. */
function prepararTroca(): void {
  try {
    salvarBanco()
  } catch (erro) {
    console.warn('[atualizacao] não consegui gravar o banco antes de atualizar:', erro)
  }
  backupDoBanco()
}

/**
 * Portátil: deixa o arquivo novo ao lado do atual e um script troca tudo depois
 * que o programa fechar (não dá para sobrescrever um .exe em execução).
 */
async function trocarPortatil(atual: string, novo: string): Promise<boolean> {
  const copia = join(dirname(atual), `${basename(atual)}.novo`)
  try {
    copyFileSync(novo, copia)
  } catch (erro) {
    // Pasta sem permissão de escrita (pendrive protegido, por exemplo).
    console.warn('[atualizacao] não consegui escrever ao lado do portátil:', erro)
    return false
  }

  const script = join(app.getPath('temp'), 'rh-delta-gas-update', 'trocar-portatil.cmd')
  const diario = join(app.getPath('temp'), 'rh-delta-gas-update', 'troca.log')
  const comandos = [
    '@echo off',
    `echo [%DATE% %TIME%] inicio da troca > "${diario}"`,
    'set tentativas=0',
    ':tentar',
    `move /Y "${atual}" "${atual}.antigo" >nul 2>&1`,
    'if not errorlevel 1 goto trocar',
    'set /a tentativas+=1',
    'if %tentativas% geq 60 goto desistir',
    `echo [%DATE% %TIME%] arquivo em uso, tentando de novo... >> "${diario}"`,
    'ping -n 2 127.0.0.1 >nul',
    'goto tentar',
    ':trocar',
    `move /Y "${copia}" "${atual}" >nul 2>&1`,
    `echo [%DATE% %TIME%] troca concluida >> "${diario}"`,
    ':desistir',
    `del "${atual}.antigo" >nul 2>&1`,
    `start "" "${atual}"`
  ]
  writeFileSync(script, comandos.join('\r\n'), 'utf8')

  const iniciou = await iniciarProcesso('cmd.exe', ['/c', script])
  if (!iniciou) {
    try {
      unlinkSync(copia)
    } catch {
      /* nada a limpar */
    }
  }
  return iniciou
}

/** Último recurso: salva o arquivo novo em Downloads e abre a pasta. */
function salvarEmDownloads(arquivo: string): EstadoAtualizacao {
  const destino = join(
    app.getPath('downloads'),
    `RH Delta Gas - Escalas ${estado.versaoNova ?? 'novo'}.exe`
  )
  try {
    copyFileSync(arquivo, destino)
    shell.showItemInFolder(destino)
    return atualizar({ fase: 'baixado', erro: null, manual: true, arquivoBaixado: destino })
  } catch (erro) {
    return atualizar({ fase: 'erro', erro: erro instanceof Error ? erro.message : String(erro) })
  }
}

/** Fecha o programa depois de disparar a troca (com saída forçada de segurança). */
function encerrarParaAtualizar(): void {
  console.log('[atualizacao] agendando saída do app para aplicar a atualização')
  setTimeout(() => app.quit(), 400)
  setTimeout(() => app.exit(0), 5000)
}

/** Inicia um programa em segundo plano; `false` se o Windows recusar. */
function iniciarProcesso(arquivo: string, argumentos: string[]): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    try {
      const processo = spawn(arquivo, argumentos, {
        detached: true,
        stdio: 'ignore',
        windowsHide: true
      })
      processo.once('error', (erro) => {
        console.error('[atualizacao] não consegui iniciar', arquivo, erro)
        resolve(false)
      })
      processo.once('spawn', () => {
        processo.unref()
        resolve(true)
      })
    } catch (erro) {
      // `spawn` pode falhar na hora (arquivo inválido, por exemplo).
      console.error('[atualizacao] não consegui iniciar', arquivo, erro)
      resolve(false)
    }
  })
}

/**
 * Instalado: um script roda o instalador em modo silencioso e, quando ele
 * termina, **reabre o programa** — o instalador assistido não reinicia o app
 * sozinho. `--updated` faz o instalador fechar a instância aberta em vez de
 * pedir para fechar; `/S` não mostra nada ao usuário.
 */
function scriptDeAtualizacao(instalador: string): string {
  const script = join(app.getPath('temp'), 'rh-delta-gas-update', 'atualizar-aplicativo.cmd')
  writeFileSync(
    script,
    [
      '@echo off',
      `start /wait "" "${instalador}" --updated /S`,
      `start "" "${process.execPath}"`,
      ''
    ].join('\r\n'),
    'utf8'
  )
  return script
}

/**
 * Aplica a atualização. Antes de qualquer coisa o banco é gravado e copiado
 * (segurança contra imprevisto) — os dados ficam em `%APPDATA%`, fora da pasta
 * do programa, então a troca de arquivos nunca os atinge.
 */
export async function instalarAtualizacao(): Promise<EstadoAtualizacao> {
  const arquivo = estado.arquivoBaixado
  if (!arquivo || !existsSync(arquivo)) {
    return atualizar({ fase: 'erro', erro: 'Nada foi baixado ainda.' })
  }

  prepararTroca()
  console.log('[atualizacao] preparando aplicação:', arquivo, '| portátil:', ehPortatil())

  const portatil = process.env.PORTABLE_EXECUTABLE_FILE?.trim()
  if (ehPortatil() && portatil && existsSync(portatil)) {
    const trocado = await trocarPortatil(portatil, arquivo)
    if (trocado) {
      atualizar({ fase: 'baixado', erro: null, manual: false })
      encerrarParaAtualizar()
      return estado
    }
    return salvarEmDownloads(arquivo)
  }

  // Instalado: o instalador troca os arquivos na mesma pasta e mantém %APPDATA%.
  const iniciou = await iniciarProcesso('cmd.exe', ['/c', scriptDeAtualizacao(arquivo)])
  if (iniciou) {
    atualizar({ fase: 'baixado', erro: null, manual: false })
    encerrarParaAtualizar()
    return estado
  }
  // Sem conseguir abrir o instalador sozinho, deixa o arquivo em Downloads.
  return salvarEmDownloads(arquivo)
}

/** Verificações automáticas: 8 s depois de abrir e a cada 6 horas. */
export function agendarVerificacoes(): void {
  setTimeout(() => void verificarAtualizacao(), 8000)
  setInterval(() => void verificarAtualizacao(), 6 * 60 * 60 * 1000)
}

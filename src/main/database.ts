/**
 * Conexão SQLite via sql.js (WebAssembly) com persistência em arquivo local.
 * O banco é carregado em memória e gravado no disco após cada importação.
 */
import { app } from 'electron'
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'fs'
import { dirname, join } from 'path'
import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js'
import { DDL, MIGRACOES, MIGRACOES_DADOS, VERSAO_SCHEMA } from './schema'

export interface StatusBanco {
  caminho: string
  existe: boolean
  importado: boolean
  arquivoOrigem: string
  importadoEm: string | null
  versaoSchema: number
  tabelas: { tabela: string; rotulo: string; registros: number }[]
  ultimaImportacao: RegistroImportacao | null
}

export interface RegistroImportacao {
  arquivo: string
  importado_em: string
  total_lojas: number
  total_colaboradores: number
  total_regras: number
  total_ferias: number
  total_ausencias: number
  mensagem: string
}

let sql: SqlJsStatic | null = null
let db: Database | null = null
let caminhoBanco = ''

/** Localiza o binário wasm do sql.js em dev e no app empacotado. */
function localizarWasm(): string {
  // Empacotado: o wasm é copiado para resources/ (extraResources) e também
  // fica descompactado em app.asar.unpacked (asarUnpack).
  const candidatos = app.isPackaged
    ? [
        join(process.resourcesPath, 'sql-wasm.wasm'),
        join(process.resourcesPath, 'app.asar.unpacked/node_modules/sql.js/dist/sql-wasm.wasm'),
        join(app.getAppPath(), 'node_modules/sql.js/dist/sql-wasm.wasm')
      ]
    : [
        join(app.getAppPath(), 'node_modules/sql.js/dist/sql-wasm.wasm'),
        join(process.cwd(), 'node_modules/sql.js/dist/sql-wasm.wasm'),
        join(process.resourcesPath ?? '', 'sql-wasm.wasm')
      ]

  const achado = candidatos.find((c) => c && existsSync(c))
  if (!achado) {
    throw new Error(
      'Não foi possível localizar o arquivo sql-wasm.wasm do sql.js. ' +
        `Caminhos testados: ${candidatos.join(' | ')}`
    )
  }
  return achado
}

export function caminhoDoBanco(): string {
  return caminhoBanco
}

export function obterBanco(): Database {
  if (!db) throw new Error('Banco de dados não inicializado.')
  return db
}

/** Executa uma instrução sem retorno. */
export function executar(sqlTexto: string, params: unknown[] = []): void {
  obterBanco().run(sqlTexto, params as never[])
}

/** Executa um SELECT e devolve as linhas como objetos. */
export function consultar<T = Record<string, unknown>>(
  sqlTexto: string,
  params: unknown[] = []
): T[] {
  const resultado = obterBanco().exec(sqlTexto, params as never[])
  if (!resultado.length) return []
  const { columns, values } = resultado[0]
  return values.map((linha) => {
    const obj: Record<string, unknown> = {}
    columns.forEach((col, i) => {
      obj[col] = linha[i]
    })
    return obj as T
  })
}

/** Conta registros de uma tabela (0 se a tabela ainda não existir). */
export function contar(tabela: string): number {
  try {
    const linhas = consultar<{ total: number }>(`SELECT COUNT(*) AS total FROM ${tabela}`)
    return Number(linhas[0]?.total ?? 0)
  } catch {
    return 0
  }
}

/** Grava o banco em memória no arquivo local. */
export function salvar(): void {
  if (!db || !caminhoBanco) return
  mkdirSync(dirname(caminhoBanco), { recursive: true })
  writeFileSync(caminhoBanco, Buffer.from(db.export()))
}

export function gravarMeta(chave: string, valor: string): void {
  executar(
    `INSERT INTO meta (chave, valor) VALUES (?, ?)
     ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor`,
    [chave, valor]
  )
}

export function lerMeta(chave: string): string | null {
  const linhas = consultar<{ valor: string }>('SELECT valor FROM meta WHERE chave = ?', [chave])
  return linhas[0]?.valor ?? null
}

/** Adiciona colunas novas em bancos antigos sem apagar dados (ver `MIGRACOES`). */
export function aplicarMigracoes(): void {
  for (const migracao of MIGRACOES) {
    const colunas = (() => {
      try {
        return consultar<{ name: string }>(`PRAGMA table_info(${migracao.tabela})`).map(
          (coluna) => coluna.name
        )
      } catch {
        return [] as string[]
      }
    })()
    if (!colunas.length || colunas.includes(migracao.coluna)) continue
    executar(migracao.sql)
  }

  aplicarMigracoesDados()
}

/**
 * Reaplica as migrações de dados (idempotentes). Precisa rodar também **depois**
 * da importação: em instalação nova o banco abre vazio, então o seed de grupos
 * 12x36 não encontra ninguém na abertura.
 */
export function aplicarMigracoesDados(): void {
  MIGRACOES_DADOS.forEach((sql) => executar(sql))
}

/**
 * Abre (ou cria) o banco e garante o schema.
 * Devolve se o arquivo é novo e a versão de schema encontrada.
 */
export interface ResultadoAbertura {
  novo: boolean
  versao: number
}

export async function abrirBanco(caminho: string): Promise<ResultadoAbertura> {
  sql = await initSqlJs({ locateFile: () => localizarWasm() })
  caminhoBanco = caminho

  const arquivoExiste = existsSync(caminho)
  if (arquivoExiste) {
    try {
      db = new sql.Database(new Uint8Array(readFileSync(caminho)))
    } catch (erro) {
      console.warn('[banco] arquivo inválido, recriando:', erro)
      db = new sql.Database()
    }
  } else {
    mkdirSync(dirname(caminho), { recursive: true })
    db = new sql.Database()
  }

  // O schema precisa existir antes de qualquer leitura da tabela meta.
  DDL.forEach((comando) => obterBanco().run(comando))
  aplicarMigracoes()
  const versao = Number(lerMeta('versao_schema') ?? 0)
  if (!versao) gravarMeta('versao_schema', String(VERSAO_SCHEMA))
  salvar()
  return { novo: !arquivoExiste, versao }
}

/** Apaga o arquivo e recria o banco vazio (usado quando o schema muda). */
export async function reiniciarBanco(caminho: string): Promise<ResultadoAbertura> {
  if (db) {
    db.close()
    db = null
  }
  if (existsSync(caminho)) unlinkSync(caminho)
  return abrirBanco(caminho)
}

export function fecharBanco(): void {
  if (db) {
    salvar()
    db.close()
    db = null
  }
}

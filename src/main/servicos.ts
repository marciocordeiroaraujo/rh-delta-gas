/**
 * Serviços de aplicação: localização da planilha, abertura do banco
 * e importação automática na primeira execução.
 */
import { app } from 'electron'
import { existsSync } from 'fs'
import { join } from 'path'
import {
  abrirBanco,
  aplicarMigracoesDados,
  caminhoDoBanco,
  consultar,
  contar,
  lerMeta,
  reiniciarBanco,
  salvar,
  type RegistroImportacao,
  type StatusBanco
} from './database'
import { importarPlanilha, type ResultadoImportacao } from './importer'
import { TABELAS_STATUS, VERSAO_SCHEMA } from './schema'

const NOME_PLANILHA = 'dados_rh.xlsx'
const NOME_BANCO = 'rh_banco.sqlite'

/**
 * Localiza a planilha de origem.
 * Empacotado: resources/dados_rh.xlsx (extraResources). Se o cliente precisar trocar a
 * planilha sem reinstalar, também aceitamos o arquivo na pasta de dados do usuário.
 */
export function localizarPlanilha(): string | null {
  const candidatos = app.isPackaged
    ? [
        join(process.resourcesPath, NOME_PLANILHA),
        join(app.getPath('userData'), NOME_PLANILHA),
        join(process.cwd(), NOME_PLANILHA),
        join(app.getAppPath(), NOME_PLANILHA)
      ]
    : [
        join(app.getAppPath(), NOME_PLANILHA),
        join(process.cwd(), NOME_PLANILHA),
        join(process.resourcesPath ?? '', NOME_PLANILHA),
        join(app.getPath('userData'), NOME_PLANILHA)
      ]
  return candidatos.find((c) => c && existsSync(c)) ?? null
}

export function caminhoArquivoBanco(): string {
  return join(app.getPath('userData'), NOME_BANCO)
}

/**
 * Abre o banco e importa a planilha quando ainda não houver dados.
 * Retorna o resultado da importação (ou null quando já havia dados).
 */
export async function inicializarAplicacao(): Promise<ResultadoImportacao | null> {
  const caminho = caminhoArquivoBanco()
  const abertura = await abrirBanco(caminho)

  // Schema mudou (nova versão do app): recria o banco e importa de novo.
  if (abertura.versao !== 0 && abertura.versao !== VERSAO_SCHEMA) {
    console.log(`[banco] schema ${abertura.versao} → ${VERSAO_SCHEMA}: recriando base.`)
    await reiniciarBanco(caminho)
  }

  const jaImportado = contar('lojas') > 0
  const forcar = process.env.RH_REIMPORTAR === '1'
  if (jaImportado && !forcar) return null

  const planilha = localizarPlanilha()
  if (!planilha) {
    throw new Error(
      `Arquivo ${NOME_PLANILHA} não encontrado. Coloque-o na pasta do aplicativo ` +
        '(ou em %APPDATA%\\rh-delta-gas) e reabra.'
    )
  }
  const resultado = importarPlanilha(planilha)
  // O seed de grupos 12x36 só encontra gente depois da importação (base nova abre vazia).
  aplicarMigracoesDados()
  salvar()
  return resultado
}

export function reimportar(): ResultadoImportacao {
  const planilha = localizarPlanilha()
  if (!planilha) {
    throw new Error(`Arquivo ${NOME_PLANILHA} não encontrado para reimportação.`)
  }
  const resultado = importarPlanilha(planilha)
  aplicarMigracoesDados()
  salvar()
  return resultado
}

export function obterStatus(): StatusBanco {
  const caminho = caminhoDoBanco() || caminhoArquivoBanco()
  const historico = consultar<RegistroImportacao>(
    `SELECT arquivo, importado_em, total_lojas, total_colaboradores, total_regras,
            total_ferias, total_ausencias, mensagem
       FROM importacoes ORDER BY id DESC LIMIT 1`
  )
  return {
    caminho,
    existe: existsSync(caminho),
    importado: contar('lojas') > 0,
    arquivoOrigem: lerMeta('arquivo_origem') ?? '—',
    importadoEm: lerMeta('importado_em'),
    versaoSchema: Number(lerMeta('versao_schema') ?? VERSAO_SCHEMA),
    tabelas: TABELAS_STATUS.map((t) => ({
      tabela: t.tabela,
      rotulo: t.rotulo,
      registros: contar(t.tabela)
    })),
    ultimaImportacao: historico[0] ?? null
  }
}

/** Consulta paginada simples usada pela tela de diagnóstico. */
export function amostra(tabela: string, limite = 20): Record<string, unknown>[] {
  const permitidas = new Set(TABELAS_STATUS.map((t) => t.tabela))
  if (!permitidas.has(tabela)) throw new Error(`Tabela não permitida: ${tabela}`)
  return consultar(`SELECT * FROM ${tabela} LIMIT ${Number(limite) || 20}`)
}

export function persistir(): void {
  salvar()
}

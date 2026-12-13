/**
 * Persistência: inserções genéricas e limpeza antes de reimportar.
 */
import { consultar, executar } from '../database'
import { TABELAS_IMPORTADAS } from '../schema'

/** Insere um registro a partir de um objeto (chaves = colunas). */
export function inserir(tabela: string, dados: Record<string, unknown>): number {
  const chaves = Object.keys(dados)
  const marcadores = chaves.map(() => '?').join(', ')
  const valores = chaves.map((k) => {
    const v = dados[k]
    return v === undefined ? null : v
  })
  executar(`INSERT INTO ${tabela} (${chaves.join(', ')}) VALUES (${marcadores})`, valores)
  const ultimo = consultar<{ id: number }>('SELECT last_insert_rowid() AS id')
  return Number(ultimo[0]?.id ?? 0)
}

/** Apaga os dados importados (mantém o schema e o histórico). */
export function limparDados(): void {
  TABELAS_IMPORTADAS.forEach((tabela) => {
    try {
      executar(`DELETE FROM ${tabela}`)
    } catch (erro) {
      console.warn(`[importacao] não foi possível limpar ${tabela}:`, erro)
    }
  })
}

/** Normaliza nome para casar registros entre abas (sem acento, minúsculo). */
export function normalizarNome(nome: string): string {
  return nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

export interface Intervalo {
  inicio: string | null
  fim: string | null
  minutos: number
}

/** Calcula o intervalo entre o fim do 1º bloco e o início do 2º. */
export function calcularIntervalo(sai1: string | null, ent2: string | null): Intervalo | null {
  if (!sai1 || !ent2) return null
  const [h1, m1] = sai1.split(':').map(Number)
  const [h2, m2] = ent2.split(':').map(Number)
  let minutos = h2 * 60 + m2 - (h1 * 60 + m1)
  if (minutos < 0) minutos += 24 * 60
  return { inicio: sai1, fim: ent2, minutos }
}

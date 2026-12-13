/**
 * Utilitários de leitura da planilha (xlsx) — conversões de célula para tipos simples.
 */
import * as XLSX from 'xlsx'

export type Linha = unknown[]
export type Grade = Linha[]

export function abrirWorkbook(caminho: string): XLSX.WorkBook {
  // cellDates: false → horas chegam como fração do dia (número), datas como serial
  return XLSX.readFile(caminho, { cellDates: false })
}

/** Converte uma aba em grade (array de arrays) com índices a partir de 0. */
export function gradeDaAba(wb: XLSX.WorkBook, nome: string): Grade {
  const ws = wb.Sheets[nome]
  if (!ws) return []
  return XLSX.utils.sheet_to_json<Linha>(ws, {
    header: 1,
    raw: true,
    defval: null,
    blankrows: true
  })
}

export function texto(v: unknown): string | null {
  if (v === null || v === undefined) return null
  if (typeof v === 'string') {
    const t = v.trim()
    return t === '' ? null : t
  }
  if (typeof v === 'number') return String(v)
  return String(v)
}

export function numero(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (typeof v === 'string') {
    const n = Number(v.replace(',', '.').replace(/[^\d.-]/g, ''))
    return Number.isFinite(n) ? n : null
  }
  return null
}

/** Converte célula de horário em texto "HH:MM". */
export function hora(v: unknown): string | null {
  if (v === null || v === undefined) return null
  if (v instanceof Date) return fmt(v.getUTCHours(), v.getUTCMinutes())
  if (typeof v === 'number' && Number.isFinite(v)) {
    if (v <= 0) return null
    const frac = v % 1
    const totalMin = Math.round(frac * 24 * 60)
    return totalMin > 0 ? fmt(Math.floor(totalMin / 60), totalMin % 60) : null
  }
  if (typeof v === 'string') {
    const m = v.trim().match(/^(\d{1,2}):(\d{2})/)
    if (m) return fmt(Number(m[1]), Number(m[2]))
  }
  return null
}

/** Converte célula de carga horária em número de horas (ex.: 42). */
export function horas(v: unknown): number | null {
  if (v === null || v === undefined) return null
  if (typeof v === 'number' && Number.isFinite(v)) return arredondar(v * 24)
  if (v instanceof Date) {
    return arredondar(v.getUTCHours() + v.getUTCMinutes() / 60)
  }
  if (typeof v === 'string') {
    const m = v.trim().match(/^(?:(\d+)\s*day[s]?,\s*)?(\d{1,2}):(\d{2})/)
    if (m) return arredondar(Number(m[1] ?? 0) * 24 + Number(m[2]) + Number(m[3]) / 60)
  }
  return null
}

/** Converte célula de data em texto ISO "AAAA-MM-DD". */
export function dataIso(v: unknown): string | null {
  if (v === null || v === undefined) return null
  if (v instanceof Date) return v.toISOString().slice(0, 10)
  if (typeof v === 'number' && Number.isFinite(v)) {
    const ms = Math.round((v - 25569) * 86400 * 1000)
    return new Date(ms).toISOString().slice(0, 10)
  }
  if (typeof v === 'string') {
    const s = v.trim()
    const br = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
    if (br) return `${br[3]}-${br[2]}-${br[1]}`
    const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/)
    if (iso) return iso[0]
  }
  return null
}

function fmt(h: number, m: number): string {
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

function arredondar(n: number): number {
  return Math.round(n * 100) / 100
}

/** Índice (0-based) da primeira linha cujo texto da coluna informada contém o termo. */
export function acharLinha(grade: Grade, termo: string, col = 0): number {
  const alvo = termo.toLowerCase()
  for (let i = 0; i < grade.length; i++) {
    const valor = grade[i]?.[col]
    if (typeof valor === 'string' && valor.toLowerCase().includes(alvo)) return i
  }
  return -1
}

/** Verdadeiro quando a linha marca o fim de um bloco (vazio ou "TOTAL"). */
export function fimDeBloco(valor: unknown): boolean {
  const t = texto(valor)
  if (!t) return true
  return /^total/i.test(t)
}

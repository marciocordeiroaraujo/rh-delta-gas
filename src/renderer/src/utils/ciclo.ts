/**
 * Fase 12 — contas de data do ciclo de folgas (6 semanas que se repetem).
 *
 * Tudo é feito com datas simples (AAAA-MM-DD) convertidas em UTC, para não
 * escorregar por causa de fuso horário ou horário de verão.
 */
export const DIAS_CURTOS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']
export const SEMANAS_DO_CICLO = 6

const MS_DIA = 86400000

export function paraIso(data: Date): string {
  return data.toISOString().slice(0, 10)
}

export function hojeIso(): string {
  return paraIso(new Date())
}

function emUtc(iso: string): number {
  return Date.parse(`${iso}T00:00:00Z`)
}

export function somarDias(iso: string, dias: number): string {
  return paraIso(new Date(emUtc(iso) + dias * MS_DIA))
}

/** Dias de `de` até `para` (positivo quando `para` é depois). */
export function diferencaEmDias(de: string, para: string): number {
  return Math.round((emUtc(para) - emUtc(de)) / MS_DIA)
}

/** Segunda-feira da semana em que a data cai. */
export function segundaFeira(iso: string): string {
  const diaSemana = new Date(emUtc(iso)).getUTCDay() // 0 = domingo
  return somarDias(iso, diaSemana === 0 ? -6 : -(diaSemana - 1))
}

/** Semanas inteiras entre duas datas (pode ser negativo). */
function semanasDe(inicio: string, fim: string): number {
  return Math.floor(diferencaEmDias(segundaFeira(inicio), segundaFeira(fim)) / 7)
}

/** Semana do ciclo (1 a 6) em que a data cai — o ciclo se repete sem fim. */
export function semanaDaData(inicioCiclo: string, data: string): number {
  const semanas = semanasDe(inicioCiclo, data)
  return (((semanas % SEMANAS_DO_CICLO) + SEMANAS_DO_CICLO) % SEMANAS_DO_CICLO) + 1
}

/**
 * Segunda-feira da semana `semana` do ciclo na **mesma volta** da data de
 * referência — é o que os botões "Semana 1..6" usam.
 */
export function segundaDaSemanaNaVolta(
  inicioCiclo: string,
  semana: number,
  referencia: string
): string {
  const atual = semanaDaData(inicioCiclo, referencia)
  return somarDias(segundaFeira(referencia), (semana - atual) * 7)
}

export function datasDaSemana(segunda: string): string[] {
  return Array.from({ length: 7 }, (_, indice) => somarDias(segunda, indice))
}

export function formatarCurta(iso: string): string {
  const [, mes, dia] = iso.split('-')
  return `${dia}/${mes}`
}

export function formatarData(iso: string): string {
  const [ano, mes, dia] = iso.split('-')
  return `${dia}/${mes}/${ano}`
}

/** "07/12 a 13/12" */
export function intervaloDaSemana(segunda: string): string {
  return `${formatarCurta(segunda)} a ${formatarCurta(somarDias(segunda, 6))}`
}

/** "07/12/2026 a 17/01/2027" (as 6 semanas do ciclo) */
export function intervaloDoCiclo(inicioCiclo: string): string {
  return `${formatarData(inicioCiclo)} a ${formatarData(somarDias(inicioCiclo, 41))}`
}

/** "dezembro de 2026" — usado para mostrar o mês da semana. */
export function mesDaData(iso: string): string {
  const meses = [
    'janeiro',
    'fevereiro',
    'março',
    'abril',
    'maio',
    'junho',
    'julho',
    'agosto',
    'setembro',
    'outubro',
    'novembro',
    'dezembro'
  ]
  const [ano, mes] = iso.split('-')
  return `${meses[Number(mes) - 1] ?? ''} de ${ano}`
}

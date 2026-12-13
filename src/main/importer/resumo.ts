/**
 * Leitura da aba "Resumo" — indicadores por loja
 * (ativos, rodízio, custo de HE, contratações sugeridas, volante regional).
 */
import { horas, numero, texto, type Grade } from './xlsxHelpers'

export interface ResumoLojaLinha {
  loja: string
  regional: string | null
  ativos: number | null
  equipeBalcao: number | null
  emRodizio: number | null
  fechaAlmoco: string | null
  abreDomingo: string | null
  pessoasAcima42h: number | null
  excessoHoras: string | null
  custoHeMes: number | null
  contratacoesCobertura: number | null
  minimoRecomendado: number | null
  custoMinimo: number | null
  volante: string | null
  afastados: number | null
  feriasUrgentes: number | null
}

function horasTexto(v: unknown): string | null {
  const h = horas(v)
  if (h === null) return texto(v)
  const inteiras = Math.floor(h)
  const minutos = Math.round((h - inteiras) * 60)
  return `${inteiras}h${String(minutos).padStart(2, '0')}`
}

export function lerResumo(grade: Grade): ResumoLojaLinha[] {
  const out: ResumoLojaLinha[] = []
  for (let i = 4; i < grade.length; i++) {
    const l = grade[i] ?? []
    const loja = texto(l[0])
    if (!loja) continue
    if (/^total/i.test(loja)) break
    const regional = texto(l[1])
    if (!regional) continue
    out.push({
      loja,
      regional,
      ativos: numero(l[2]),
      equipeBalcao: numero(l[3]),
      emRodizio: numero(l[4]),
      fechaAlmoco: texto(l[5]),
      abreDomingo: texto(l[6]),
      pessoasAcima42h: numero(l[7]),
      excessoHoras: horasTexto(l[8]),
      custoHeMes: numero(l[9]),
      contratacoesCobertura: numero(l[10]),
      minimoRecomendado: numero(l[11]),
      custoMinimo: numero(l[12]),
      volante: texto(l[13]),
      afastados: numero(l[14]),
      feriasUrgentes: numero(l[15])
    })
  }
  return out
}

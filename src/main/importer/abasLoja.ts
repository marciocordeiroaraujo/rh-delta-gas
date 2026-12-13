/**
 * Leitura das abas de loja (seções 2, 3, 5 e 6 de cada aba).
 */
import {
  acharLinha,
  dataIso,
  fimDeBloco,
  hora,
  horas,
  numero,
  texto,
  type Grade
} from './xlsxHelpers'

export interface HorarioBruto {
  ent1: string | null
  sai1: string | null
  ent2: string | null
  sai2: string | null
}

export interface ColaboradorBruto {
  num: number | null
  nome: string
  cargo: string | null
  categoria: string | null
  situacao: string | null
  admissao: string | null
  sexo: string | null
  horasMes: number | null
  salario: number | null
  periculosidade: string | null
  atualSeg: HorarioBruto
  atualSab: HorarioBruto
  atualDom: { ent: string | null; sai: string | null }
  horasSemana: number | null
  excesso44: number | null
  excesso42: number | null
  custoHeMes: number | null
  alertas: string | null
}

export interface RegraBruta {
  nome: string
  regime: string | null
  blocos: string | null
  seg: HorarioBruto
  sab: HorarioBruto
  dom: { ent: string | null; sai: string | null }
  horasDia: number | null
  semanaSemSabado: number | null
  semanaComSabado: number | null
  excesso42: number | null
  folgas: string | null
  observacao: string | null
}

export interface FeriasBruta {
  nome: string
  cargo: string | null
  admissao: string | null
  fimPeriodo: string | null
  prazoLimite: string | null
  inicioSugerido: string | null
  fim30dias: string | null
  cobertura: string | null
  observacao: string | null
}

export interface RecomendacaoBruta {
  topico: string | null
  texto: string | null
}

export interface LojaLida {
  colaboradores: ColaboradorBruto[]
  regras: RegraBruta[]
  ferias: FeriasBruta[]
  recomendacoes: RecomendacaoBruta[]
}

const bloco = (linha: unknown[], c: number): HorarioBruto => ({
  ent1: hora(linha[c]),
  sai1: hora(linha[c + 1]),
  ent2: hora(linha[c + 2]),
  sai2: hora(linha[c + 3])
})

export function lerAbaLoja(grade: Grade): LojaLida {
  return {
    colaboradores: lerSecao2(grade),
    regras: lerSecao3(grade),
    ferias: lerSecao5(grade),
    recomendacoes: lerSecao6(grade)
  }
}

function lerSecao2(grade: Grade): ColaboradorBruto[] {
  const inicio = acharLinha(grade, '2. COLABORADORES')
  if (inicio < 0) return []
  const out: ColaboradorBruto[] = []
  for (let i = inicio + 3; i < grade.length; i++) {
    const linha = grade[i] ?? []
    if (fimDeBloco(linha[1])) break
    const nome = texto(linha[1])
    if (!nome) break
    out.push({
      num: numero(linha[0]),
      nome,
      cargo: texto(linha[2]),
      categoria: texto(linha[3]),
      situacao: texto(linha[4]),
      admissao: dataIso(linha[5]),
      sexo: texto(linha[6]),
      horasMes: numero(linha[7]),
      salario: numero(linha[8]),
      periculosidade: texto(linha[9]),
      atualSeg: bloco(linha, 10),
      atualSab: bloco(linha, 14),
      atualDom: { ent: hora(linha[18]), sai: hora(linha[19]) },
      horasSemana: horas(linha[20]),
      excesso44: horas(linha[21]),
      excesso42: horas(linha[22]),
      custoHeMes: numero(linha[23]),
      alertas: texto(linha[24])
    })
  }
  return out
}

function lerSecao3(grade: Grade): RegraBruta[] {
  const inicio = acharLinha(grade, '3. HORÁRIO DE TRABALHO IDEAL')
  if (inicio < 0) return []
  const out: RegraBruta[] = []
  for (let i = inicio + 3; i < grade.length; i++) {
    const linha = grade[i] ?? []
    if (fimDeBloco(linha[1])) break
    const nome = texto(linha[1])
    if (!nome) break
    out.push({
      nome,
      regime: texto(linha[3]),
      blocos: extrairBlocos(texto(linha[3])),
      seg: bloco(linha, 4),
      sab: bloco(linha, 8),
      dom: { ent: hora(linha[12]), sai: hora(linha[13]) },
      horasDia: horas(linha[14]),
      semanaSemSabado: horas(linha[15]),
      semanaComSabado: horas(linha[16]),
      excesso42: horas(linha[17]),
      folgas: texto(linha[18]),
      observacao: texto(linha[19])
    })
  }
  return out
}

function lerSecao5(grade: Grade): FeriasBruta[] {
  const inicio = acharLinha(grade, '5. FÉRIAS')
  if (inicio < 0) return []
  const out: FeriasBruta[] = []
  for (let i = inicio + 2; i < grade.length; i++) {
    const linha = grade[i] ?? []
    const nome = texto(linha[1])
    if (!nome) continue
    if (/^(regras|observa|legenda)/i.test(nome)) break
    if (!texto(linha[3]) && !texto(linha[4]) && !texto(linha[6])) continue
    out.push({
      nome,
      cargo: texto(linha[2]),
      admissao: dataIso(linha[3]),
      fimPeriodo: dataIso(linha[4]),
      prazoLimite: dataIso(linha[5]),
      inicioSugerido: dataIso(linha[6]),
      fim30dias: dataIso(linha[7]),
      cobertura: texto(linha[8]),
      observacao: texto(linha[9])
    })
  }
  return out
}

function lerSecao6(grade: Grade): RecomendacaoBruta[] {
  const inicio = acharLinha(grade, '6. RECOMENDAÇÕES')
  if (inicio < 0) return []
  const out: RecomendacaoBruta[] = []
  for (let i = inicio + 1; i < grade.length; i++) {
    const linha = grade[i] ?? []
    const topico = texto(linha[1])
    const corpo = texto(linha[2])
    if (!topico && !corpo) continue
    if (!corpo) continue
    out.push({ topico, texto: corpo })
  }
  return out
}

/** Extrai códigos de bloco do texto do regime (ex.: "P01 · SAB1 — Turno A" → "P01,SAB1"). */
export function extrairBlocos(regime: string | null): string | null {
  if (!regime) return null
  const achados = regime.match(/\b(P0[0-7]|J6M|J6T|N1|E4M|E4T|E6M|E6T|SAB[1-4]|DOM[12])\b/g)
  return achados && achados.length ? [...new Set(achados)].join(',') : null
}

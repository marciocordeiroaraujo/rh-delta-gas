/**
 * Leitura das abas estruturais: "Funcionamento das Lojas", "Quadro de Horários",
 * "Quadro de Folgas" e "Premissas".
 */
import { acharLinha, dataIso, hora, horas, numero, texto, type Grade } from './xlsxHelpers'

export interface LojaLinha {
  nome: string
  regional: string | null
  segAbreAtual: string | null
  segFechaAtual: string | null
  segAbreProp: string | null
  segFechaProp: string | null
  sabAbreAtual: string | null
  sabFechaAtual: string | null
  sabAbreProp: string | null
  sabFechaProp: string | null
  domAbre: string | null
  domFecha: string | null
  almocoLoja: string | null
  sabTardeProposto: string | null
  alternativaSemSabado: string | null
}

export interface BlocoLinha {
  codigo: string
  descricao: string | null
  ent1: string | null
  sai1: string | null
  ent2: string | null
  sai2: string | null
  horasDia: number | null
  semana5dias: number | null
  qtdPessoas: number | null
  ondeAplica: string | null
}

export interface CombinacaoLinha {
  combinacao: string
  regime: string | null
  semanaSemSabado: number | null
  semanaComSabado: number | null
  semanaComDomingo: number | null
  trabalhaSabadoTarde: string | null
  qtdPessoas: number | null
  lojas: string | null
}

export interface FolgaLinha {
  loja: string
  nome: string
  cargo: string | null
  sexo: string | null
  codigo: string | null
  semanas: string[]
  regra: string | null
}

export interface PremissaLinha {
  parametro: string
  valorTexto: string | null
  valorNum: number | null
  fonte: string | null
}

const RE_CODIGO = /^(P0[0-7]|J6M|J6T|N1|E4M|E4T|E6M|E6T|SAB[1-4]|DOM[12])$/

export function lerFuncionamento(grade: Grade): LojaLinha[] {
  const out: LojaLinha[] = []
  for (let i = 4; i < grade.length; i++) {
    const l = grade[i] ?? []
    const nome = texto(l[0])
    const regional = texto(l[1])
    if (!nome || !regional) continue
    out.push({
      nome,
      regional,
      segAbreAtual: hora(l[2]),
      segFechaAtual: hora(l[3]),
      segAbreProp: hora(l[4]),
      segFechaProp: hora(l[5]),
      sabAbreAtual: hora(l[6]),
      sabFechaAtual: hora(l[7]),
      sabAbreProp: hora(l[8]),
      sabFechaProp: hora(l[9]),
      domAbre: hora(l[10]) ?? texto(l[10]),
      domFecha: hora(l[11]) ?? texto(l[11]),
      almocoLoja: texto(l[12]),
      sabTardeProposto: texto(l[13]),
      alternativaSemSabado: texto(l[14])
    })
  }
  return out
}

export function lerBlocos(grade: Grade): BlocoLinha[] {
  const inicio = acharLinha(grade, 'A. Blocos')
  const fim = acharLinha(grade, 'B. Combina')
  const de = inicio >= 0 ? inicio : 4
  const ate = fim >= 0 ? fim : grade.length
  const out: BlocoLinha[] = []
  for (let i = de; i < ate; i++) {
    const l = grade[i] ?? []
    const codigo = texto(l[0])
    if (!codigo || !RE_CODIGO.test(codigo)) continue
    out.push({
      codigo,
      descricao: texto(l[1]),
      ent1: hora(l[2]),
      sai1: hora(l[3]),
      ent2: hora(l[4]),
      sai2: hora(l[5]),
      horasDia: horas(l[6]),
      semana5dias: horas(l[7]),
      qtdPessoas: numero(l[8]),
      ondeAplica: texto(l[9])
    })
  }
  return out
}

export function lerCombinacoes(grade: Grade): CombinacaoLinha[] {
  const inicio = acharLinha(grade, 'B. Combina')
  const de = inicio >= 0 ? inicio + 2 : 28
  const out: CombinacaoLinha[] = []
  for (let i = de; i < grade.length; i++) {
    const l = grade[i] ?? []
    const combinacao = texto(l[0])
    if (!combinacao) continue
    if (!texto(l[1])) continue
    out.push({
      combinacao,
      regime: texto(l[1]),
      semanaSemSabado: horas(l[2]),
      semanaComSabado: horas(l[3]),
      semanaComDomingo: horas(l[4]),
      trabalhaSabadoTarde: texto(l[5]),
      qtdPessoas: numero(l[6]),
      lojas: texto(l[9])
    })
  }
  return out
}

export function lerFolgas(grade: Grade): FolgaLinha[] {
  const out: FolgaLinha[] = []
  for (let i = 4; i < grade.length; i++) {
    const l = grade[i] ?? []
    const loja = texto(l[0])
    const nome = texto(l[2])
    if (loja && /^tipos de folga/i.test(loja)) break
    if (!loja || !nome) continue
    out.push({
      loja,
      nome,
      cargo: texto(l[3]),
      sexo: texto(l[4]),
      codigo: texto(l[5]),
      semanas: [6, 7, 8, 9, 10, 11].map((c) => texto(l[c]) ?? ''),
      regra: texto(l[12])
    })
  }
  return out
}

export function lerPremissas(grade: Grade): PremissaLinha[] {
  const out: PremissaLinha[] = []
  for (let i = 3; i < grade.length; i++) {
    const l = grade[i] ?? []
    const parametro = texto(l[0])
    if (!parametro) continue
    if (/^regras aplicadas/i.test(parametro)) continue
    if (/^legenda/i.test(parametro)) continue
    const bruto = l[1]
    const num = typeof bruto === 'number' ? bruto : null
    const valorTexto = num !== null ? String(num) : (dataIso(bruto) ?? texto(bruto))
    out.push({ parametro, valorTexto, valorNum: num, fonte: texto(l[2]) })
  }
  return out
}

/**
 * Fase 13 — geração automática da escala de uma loja.
 *
 * Um clique distribui as folgas do ciclo de 6 semanas e a cobertura da grade
 * respeitando: 5x2 (2 folgas, DSR em dias seguidos), domingo de folga por sexo
 * (mulher a cada 2 semanas, homem a cada 3), dias bloqueados por restrição
 * individual, plantão 12x36 Par/Ímpar, carga contratual (42h/30h/36h), e a
 * **cobertura da loja** (abertura, fechamento, mínimo de pessoas por dia e
 * almoço escalonado). O resultado é auditado antes de voltar para a tela.
 */
import type {
  CelulaDia,
  EscalaSemana,
  LinhaEscala,
  ParametrosRh,
  PeriodoDia
} from '../../../preload/tipos'
import {
  DIAS_SEMANA,
  estaAusente,
  limiteDoColaborador,
  minutos,
  regimeDoColaborador,
  type Regime,
  type SinalEmergencia
} from './tiposAuditoria'
import { horarioDaLoja, horasDaSemana, lacunas } from './auditoriaBase'
import { folgasDaSemana } from './geradorRodizio'
import { clonarEscala, recalcular } from './rebalanceadorBase'
import { auditarEscala } from './validadorCLT'

const SEMANAS = 6
/** Pares de folga em dias seguidos (DSR de 24h). O último par vira a semana (Dom+Seg). */
const PARES: Array<[number, number]> = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [4, 5],
  [5, 6],
  [6, 0]
]

export interface PessoaGerada {
  colaboradorId: number
  nome: string
  cargo: string | null
  regime: Regime
  folgasAntes: string[]
  folgasDepois: string[]
  horasSemana: number
  observacao: string | null
}

export interface DiaGerado {
  indice: number
  nome: string
  aberto: boolean
  /** Quantas pessoas precisam estar trabalhando para cobrir a loja. */
  necessarios: number
  trabalhando: number
  folgando: number
  coberturaOk: boolean
}

export interface ResultadoGeracao {
  loja: string
  semana: number
  pessoas: PessoaGerada[]
  dias: DiaGerado[]
  /** Pronto para `salvarCicloLoja` (6 semanas por colaborador). */
  ciclo: Array<{ colaboradorId: number; semanas: string[][] }>
  antes: { criticos: number; alertas: number }
  depois: { criticos: number; alertas: number }
  restantes: SinalEmergencia[]
  avisos: string[]
}

/**
 * Janelas do revezamento de domingo (índices 0-5 = semanas 1-6), conforme a
 * auditoria: mulheres precisam de 1 domingo de folga a cada 2 semanas; homens a
 * cada 3. A janela pode ser cumprida em qualquer semana dela.
 */
function janelasDeRevezamento(sexo: string | null): number[][] {
  const normalizado = (sexo ?? '').toUpperCase()
  if (normalizado === 'F') {
    return [
      [0, 1],
      [2, 3],
      [4, 5]
    ]
  }
  if (normalizado === 'M') {
    return [[0, 1, 2], [3, 4, 5]]
  }
  return [[0, 1], [2, 3], [4, 5]]
}

/** Dias em que o turno funciona (fallback: todos, para cadastros antigos). */
function diasDoTurno(linha: LinhaEscala): boolean[] {
  return linha.podeTrabalhar ?? Array.from({ length: 7 }, () => true)
}

/** Dias de folga obrigatórios por restrição individual. */
function diasBloqueados(linha: LinhaEscala): number[] {
  return linha.diasBloqueados
    .map((dia) => DIAS_SEMANA.indexOf(dia))
    .filter((indice) => indice >= 0)
}

/** Quantas folgas a semana precisa (2 no 5x2; 1 na jornada de 6h em 6x1). */
function quantasFolgas(linha: LinhaEscala, parametros: ParametrosRh): number {
  const limite = limiteDoColaborador(linha, parametros)
  const horas = linha.horasDia && linha.horasDia > 0 ? linha.horasDia : parametros.cargaDiariaPadrao
  return Math.min(4, Math.max(1, folgasDaSemana(limite, horas)))
}

function celulaFolga(): CelulaDia {
  return { status: 'folga', codigo: null, horario: null, detalhe: 'FOLGA', periodos: [] }
}

function categoriaDia(indice: number): string {
  return indice === 6 ? 'dom' : indice === 5 ? 'sab' : 'util'
}

function trabalha(celula: CelulaDia): boolean {
  return celula.status === 'trabalho' || celula.status === 'plantao'
}

/** Modelo de trabalho do mesmo tipo de dia (para reconstruir um dia que era folga). */
function modeloDeTrabalho(linha: LinhaEscala, dia: number): CelulaDia | null {
  const mesmaCategoria = linha.dias.findIndex(
    (celula, indice) =>
      indice !== dia && trabalha(celula) && categoriaDia(indice) === categoriaDia(dia)
  )
  const alternativa = linha.dias.findIndex((celula, indice) => indice !== dia && trabalha(celula))
  const indice = mesmaCategoria >= 0 ? mesmaCategoria : alternativa
  if (indice < 0) return null
  return { ...linha.dias[indice], periodos: linha.dias[indice].periodos.map((p) => ({ ...p })) }
}

/** Períodos de trabalho da pessoa num dia (horário real do turno, não da folga atual). */
function periodosDoTurno(linha: LinhaEscala, dia: number): PeriodoDia[] | null {
  const porTipo = linha.periodosTurno
  if (porTipo) {
    const periodos = dia === 6 ? porTipo.domingo : dia === 5 ? porTipo.sabado : porTipo.semana
    return periodos.length ? periodos : null
  }

  if (!diasDoTurno(linha)[dia]) return null
  const categoria = categoriaDia(dia)
  const mesma = linha.dias.find(
    (celula, indice) => trabalha(celula) && categoriaDia(indice) === categoria
  )
  const modelo = mesma ?? linha.dias.find((celula) => trabalha(celula))
  return modelo ? modelo.periodos : null
}

/** Coloca exatamente as folgas pedidas na semana (clone da escala). */
function aplicarFolgas(escala: EscalaSemana, colaboradorId: number, folgas: string[]): boolean {
  const linha = escala.linhas.find((item) => item.colaboradorId === colaboradorId)
  if (!linha) return false

  const alvo = new Set(folgas)
  for (let indice = 0; indice < DIAS_SEMANA.length; indice++) {
    const deveFolgar = alvo.has(DIAS_SEMANA[indice])
    const folgaAgora = linha.dias[indice].status === 'folga'
    if (deveFolgar === folgaAgora) continue
    if (deveFolgar) {
      linha.dias[indice] = celulaFolga()
    } else {
      const modelo = modeloDeTrabalho(linha, indice)
      if (!modelo) return false
      linha.dias[indice] = modelo
    }
  }
  linha.folgas = [...alvo]
  return true
}

/** Folgas de uma pessoa numa semana, respeitando as vagas do dia (cobertura). */
function folgasDaPessoa(
  linha: LinhaEscala,
  parametros: ParametrosRh,
  semana: number,
  fora: Array<Set<number>>,
  cobre: (dia: number, fora: Set<number>) => boolean,
  querDomingo: boolean
): { folgas: string[]; aviso: string | null } {
  const turno = diasDoTurno(linha)
  const bloqueados = diasBloqueados(linha)
  const necessarias = Math.max(quantasFolgas(linha, parametros), bloqueados.length)
  const escolhidas = new Set<number>(bloqueados.slice(0, necessarias))

  // A folga "anda" no ciclo: o ponto de partida gira com a pessoa e com a semana.
  const inicio = ((Math.abs(linha.colaboradorId) % PARES.length) + (semana - 1)) % PARES.length
  const pares = [...PARES.slice(inicio), ...PARES.slice(0, inicio)].map((par) => [par[0], par[1]])

  // Nas semanas do revezamento de domingo, o par começa sempre pelo domingo
  // (Dom+Sáb, Dom+Seg, …) — inclusive para quem não tem turno no domingo.
  const blocos: number[][] = querDomingo
    ? [[6, 5], [6, 0], [6, 1], [6, 2], [6, 3], [6, 4], [6]]
    : pares

  // Uma folga só entra se a loja continuar coberta naquele dia (mesma regra da
  // auditoria: janela de funcionamento + mínimo de pessoas). O domingo vale
  // mesmo para quem não tem turno no domingo, porque é o revezamento do DSR.
  const serve = (dia: number): boolean => {
    if (escolhidas.has(dia)) return true
    const depois = new Set(fora[dia])
    depois.add(linha.colaboradorId)
    return cobre(dia, depois)
  }

  for (const bloco of blocos) {
    if (escolhidas.size >= necessarias) break
    const faltam = necessarias - escolhidas.size
    let usar = bloco.slice(0, faltam)

    // Precisa de uma folga só: prefira um dia que a pessoa realmente trabalha
    // (o domingo fica para quando é o revezamento).
    if (faltam === 1 && !querDomingo && !turno[usar[0]]) {
      const comTurno = bloco.find((dia) => turno[dia] && serve(dia))
      if (comTurno !== undefined) usar = [comTurno]
    }

    if (!usar.every(serve)) continue
    usar.forEach((dia) => {
      escolhidas.add(dia)
      fora[dia].add(linha.colaboradorId)
    })
  }

  const folgas = DIAS_SEMANA.filter((_, indice) => escolhidas.has(indice))
  const faltando = necessarias - folgas.length
  return {
    folgas,
    aviso: faltando > 0 ? `sem vaga para ${faltando} folga(s) sem deixar a loja descoberta` : null
  }
}

/**
 * Gera a escala da loja (folgas do ciclo de 6 semanas + cobertura) já auditada.
 * Nada é gravado aqui: a tela mostra a prévia e grava depois.
 */
export function gerarEscalaDaLoja(
  escala: EscalaSemana,
  parametros: ParametrosRh,
  semanaVista: number
): ResultadoGeracao {
  const avisos: string[] = []
  const pessoas = escala.linhas.filter((linha) => !linha.volanteGrupo)
  const elegiveis: LinhaEscala[] = []

  for (const linha of pessoas) {
    if (estaAusente(linha.situacao, linha.ausencia)) continue
    if (regimeDoColaborador(linha) === '12x36') continue
    if (!linha.codigoTurno) {
      avisos.push(`${linha.nome}: sem turno definido — ficou fora da geração.`)
      continue
    }
    elegiveis.push(linha)
  }
  if (!elegiveis.length) avisos.push('Nenhum colaborador 5x2 nesta loja para gerar escala.')

  /** Quem consegue trabalhar em cada dia (turno funciona + sem restrição individual). */
  const disponiveis = DIAS_SEMANA.map((dia, indice) =>
    elegiveis.filter((l) => diasDoTurno(l)[indice] && !l.diasBloqueados.includes(dia))
  )

  /**
   * Quantas pessoas precisam estar na loja por dia: o mínimo da loja e, quando
   * existe equipe, pelo menos 2 (para o almoço escalonado).
   */
  const alvo = DIAS_SEMANA.map((_, indice) => {
    if (!escala.abertos[indice]) return 0
    const minimo = Math.max(1, escala.loja.minColaboradores ?? 1)
    return Math.min(disponiveis[indice].length, Math.max(minimo, 2))
  })

  const ciclo = new Map<number, string[][]>()
  elegiveis.forEach((l) =>
    ciclo.set(l.colaboradorId, Array.from({ length: SEMANAS }, () => [] as string[]))
  )
  const faltas = new Map<number, string>()
  /** Quais janelas de revezamento de domingo cada pessoa já cumpriu. */
  const domingosCumpridos = new Map<number, Set<number>>()

  /** Intervalos de trabalho de cada pessoa em cada dia (para checar cobertura). */
  const periodos = new Map<number, Array<PeriodoDia[] | null>>()
  elegiveis.forEach((linha) =>
    periodos.set(
      linha.colaboradorId,
      DIAS_SEMANA.map((_, indice) => periodosDoTurno(linha, indice))
    )
  )

  /** Mesma regra de cobertura da auditoria: janela do dia + mínimo de pessoas. */
  const cobre = (dia: number, fora: Set<number>): boolean => {
    const horario = horarioDaLoja(escala.loja, dia)
    if (!horario) return true
    const intervalos: Array<[number, number]> = []
    let presentes = 0

    for (const linha of elegiveis) {
      if (fora.has(linha.colaboradorId)) continue
      const doDia = periodos.get(linha.colaboradorId)?.[dia]
      if (!doDia?.length) continue
      presentes += 1
      for (const periodo of doDia) {
        const inicio = minutos(periodo.entrada)
        let fim = minutos(periodo.saida)
        if (fim <= inicio) fim = 1440
        intervalos.push([inicio, fim])
      }
    }

    if (presentes < Math.max(1, escala.loja.minColaboradores ?? 1)) return false
    const buracos = lacunas(horario.abre, horario.fecha, intervalos)
      .filter(([ini, fim]) => !(escala.loja.fechaAlmoco && ini >= 720 && fim <= 840))
      .filter(([ini, fim]) => fim - ini >= 15)
    return buracos.length === 0
  }

  for (let semana = 1; semana <= SEMANAS; semana += 1) {
    /** Quem já está de folga em cada dia nesta semana (gerado agora). */
    const fora: Array<Set<number>> = DIAS_SEMANA.map(() => new Set<number>())
    const ordem = [...elegiveis].sort((a, b) => {
      const n = Math.max(1, elegiveis.length)
      return ((a.colaboradorId + semana * 3) % n) - ((b.colaboradorId + semana * 3) % n)
    })

    for (const linha of ordem) {
      const janelas = janelasDeRevezamento(linha.sexo)
      const cumpridas = domingosCumpridos.get(linha.colaboradorId) ?? new Set<number>()
      const pendente = janelas.some(
        (janela, indice) => janela.includes(semana - 1) && !cumpridas.has(indice)
      )
      const querDomingo =
        escala.loja.abreDomingo &&
        !linha.diasBloqueados.includes('Dom') &&
        pendente &&
        cumpridas.size < janelas.length

      const { folgas, aviso } = folgasDaPessoa(linha, parametros, semana, fora, cobre, querDomingo)
      ciclo.get(linha.colaboradorId)![semana - 1] = folgas

      // Domingo de folga cumpre a janela do revezamento a que ele pertence.
      if (folgas.includes('Dom')) {
        janelas.forEach((janela, indice) => {
          if (janela.includes(semana - 1)) cumpridas.add(indice)
        })
      }
      domingosCumpridos.set(linha.colaboradorId, cumpridas)
      if (aviso && !faltas.has(linha.colaboradorId)) faltas.set(linha.colaboradorId, aviso)
    }
  }

  /* ---------------------- simulação da semana vista ---------------------- */
  const antes = auditarEscala(escala, parametros)
  let simulada = clonarEscala(escala)
  elegiveis.forEach((linha) =>
    aplicarFolgas(simulada, linha.colaboradorId, ciclo.get(linha.colaboradorId)![semanaVista - 1])
  )
  recalcular(simulada)
  let auditoria = auditarEscala(simulada, parametros)

  // Se ainda sobrar conflito crítico de cobertura/almoço, tenta mover uma folga.
  for (let tentativa = 0; tentativa < 8; tentativa += 1) {
    const critico = auditoria.sinais.find(
      (sinal) =>
        sinal.severidade === 'critico' &&
        (sinal.tipo === 'cobertura' || sinal.tipo === 'almoco') &&
        sinal.dia !== undefined
    )
    if (!critico || critico.dia === undefined) break
    const dia = critico.dia

    const folgando = simulada.linhas.filter(
      (linha) => ciclo.has(linha.colaboradorId) && linha.folgas.includes(DIAS_SEMANA[dia])
    )
    let melhorouAgora = false

    for (const linha of folgando) {
      const destinos = DIAS_SEMANA.map((_, indice) => indice).filter(
        (indice) => indice !== dia && !linha.folgas.includes(DIAS_SEMANA[indice])
      )
      for (const destino of destinos) {
        const propostos = [
          ...linha.folgas.filter((nome) => nome !== DIAS_SEMANA[dia]),
          DIAS_SEMANA[destino]
        ]
        const tentativaEscala = clonarEscala(simulada)
        if (!aplicarFolgas(tentativaEscala, linha.colaboradorId, propostos)) continue
        recalcular(tentativaEscala)
        const nova = auditarEscala(tentativaEscala, parametros)
        // Só aceita se não criar nenhum conflito crítico novo.
        const chavesAtuais = new Set(
          auditoria.sinais.filter((s) => s.severidade === 'critico').map((s) => s.id)
        )
        const chavesNovas = nova.sinais.filter((s) => s.severidade === 'critico').map((s) => s.id)
        const criouNovo = chavesNovas.some((id) => !chavesAtuais.has(id))
        if (criouNovo || chavesNovas.length >= chavesAtuais.size) continue
        simulada = tentativaEscala
        auditoria = nova
        ciclo.get(linha.colaboradorId)![semanaVista - 1] = propostos
        melhorouAgora = true
        break
      }
      if (melhorouAgora) break
    }

    if (!melhorouAgora) break
  }

  /* ------------------------------- resultado ------------------------------ */
  const dias: DiaGerado[] = DIAS_SEMANA.map((nome, indice) => {
    const semVolante = simulada.linhas.filter((linha) => !linha.volanteGrupo)
    return {
      indice,
      nome,
      aberto: escala.abertos[indice],
      necessarios: alvo[indice],
      trabalhando: semVolante.filter((linha) => trabalha(linha.dias[indice])).length,
      folgando: semVolante.filter((linha) => linha.dias[indice].status === 'folga').length,
      coberturaOk: !auditoria.sinais.some(
        (sinal) => sinal.dia === indice && sinal.severidade === 'critico'
      )
    }
  })

  const pessoasGeradas: PessoaGerada[] = elegiveis.map((linha) => {    const depois = ciclo.get(linha.colaboradorId)![semanaVista - 1]
    const simuladaLinha = simulada.linhas.find((x) => x.colaboradorId === linha.colaboradorId)
    return {
      colaboradorId: linha.colaboradorId,
      nome: linha.nome,
      cargo: linha.cargo,
      regime: regimeDoColaborador(linha),
      folgasAntes: [...linha.folgas],
      folgasDepois: depois,
      horasSemana: simuladaLinha ? horasDaSemana(simuladaLinha) : 0,
      observacao: faltas.get(linha.colaboradorId) ?? null
    }
  })

  if (auditoria.criticos > antes.criticos) {
    avisos.push(
      `A geração deixou ${auditoria.criticos - antes.criticos} conflito(s) crítico(s) a mais que a escala atual — confira os pontos abaixo antes de aplicar.`
    )
  }
  if (auditoria.sinais.some((sinal) => sinal.tipo === 'domingo')) {
    avisos.push(
      'Alguém ficou sem domingo de folga no período: são mais pessoas precisando de domingo do que a loja comporta nessa semana — confira o turno de domingo ou o mínimo de pessoal da loja.'
    )
  }
  if (auditoria.sinais.some((sinal) => sinal.tipo === 'noite_descoberta')) {
    avisos.push(
      'Há noite sem vigia/porteiro: confira o grupo de plantão (Par/Ímpar) no cadastro dessas pessoas.'
    )
  }
  faltas.forEach((texto, id) => {
    const nome = pessoasGeradas.find((p) => p.colaboradorId === id)?.nome ?? 'Colaborador'
    avisos.push(`${nome}: ${texto}.`)
  })

  return {
    loja: escala.loja.nome,
    semana: semanaVista,
    pessoas: pessoasGeradas,
    dias,
    ciclo: elegiveis.map((linha) => ({
      colaboradorId: linha.colaboradorId,
      semanas: ciclo.get(linha.colaboradorId)!
    })),
    antes: { criticos: antes.criticos, alertas: antes.alertas },
    depois: { criticos: auditoria.criticos, alertas: auditoria.alertas },
    restantes: auditoria.sinais,
    avisos
  }
}


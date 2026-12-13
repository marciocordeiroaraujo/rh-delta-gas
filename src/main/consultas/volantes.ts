/** Agenda real dos volantes regionais: grupos, alocações por semana e validações. */
import { consultar, executar, salvar } from '../database'
import type { AlocarVolante, VolanteGrupo, VolanteOcupacao } from '../../preload/tipos'
import { horarioValido } from './lojas'

export const DIAS_VOLANTE = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']
const LIMITE_DIAS = 5

interface LojaBruta {
  id: number
  nome: string
  regional: string | null
  volante: string
}

interface AlocacaoBruta {
  id: number
  grupo: string
  semana: number
  dia: string
  lojaId: number
  loja: string
  observacao: string | null
}

interface LojaAlvo {
  id: number
  nome: string
  volante: string | null
  segFecha: string | null
  sabAbre: string | null
  sabFecha: string | null
  domAbre: string | null
}

export function listarVolantes(semana: number): VolanteGrupo[] {
  const lojas = consultar<LojaBruta>(
    `SELECT l.id, l.nome, l.regional, r.volante
       FROM lojas l
       JOIN resumo_lojas r ON r.loja = l.nome
      WHERE r.volante IS NOT NULL AND TRIM(r.volante) <> ''
      ORDER BY r.volante, l.nome`
  )

  const alocacoes = consultar<AlocacaoBruta>(
    `SELECT a.id, a.volante_grupo AS grupo, a.semana, a.dia,
            a.loja_id AS lojaId, l.nome AS loja, a.observacao
       FROM volantes_alocacoes a
       JOIN lojas l ON l.id = a.loja_id
      WHERE a.semana = ?
      ORDER BY a.dia`,
    [semana]
  )

  const grupos = new Map<string, VolanteGrupo>()
  lojas.forEach((loja) => {
    const grupo = grupos.get(loja.volante) ?? {
      grupo: loja.volante,
      lojas: [],
      alocacoes: [],
      diasUsados: 0
    }
    grupo.lojas.push({ id: loja.id, nome: loja.nome, regional: loja.regional ?? '—' })
    grupos.set(loja.volante, grupo)
  })

  alocacoes.forEach((alocacao) => {
    const grupo = grupos.get(alocacao.grupo)
    if (grupo) grupo.alocacoes.push(alocacao)
  })

  return [...grupos.values()]
    .map((grupo) => ({ ...grupo, diasUsados: new Set(grupo.alocacoes.map((a) => a.dia)).size }))
    .sort((a, b) => a.grupo.localeCompare(b.grupo, 'pt-BR'))
}

/** Agenda do grupo na semana (todas as lojas) — usada na grade e nas sugestões. */
export function agendaDoGrupo(grupo: string | null, semana: number): VolanteOcupacao[] {
  if (!grupo) return []
  const linhas = consultar<{ dia: string; lojaId: number; loja: string }>(
    `SELECT a.dia, a.loja_id AS lojaId, l.nome AS loja
       FROM volantes_alocacoes a
       JOIN lojas l ON l.id = a.loja_id
      WHERE a.volante_grupo = ? AND a.semana = ?`,
    [grupo, semana]
  )
  return linhas
    .map((linha) => ({
      dia: DIAS_VOLANTE.indexOf(linha.dia),
      lojaId: linha.lojaId,
      loja: linha.loja
    }))
    .filter((linha) => linha.dia >= 0)
}

export function alocarVolante(dados: AlocarVolante): void {
  const dia = dados.dia.trim()
  const semana = Math.round(Number(dados.semana))
  if (!DIAS_VOLANTE.includes(dia)) throw new Error('Dia da semana inválido.')
  if (!Number.isFinite(semana) || semana < 1 || semana > 6) throw new Error('Semana inválida.')

  const loja = consultar<LojaAlvo>(
    `SELECT l.id, l.nome, r.volante,
            l.seg_fecha_prop AS segFecha, l.sab_abre_prop AS sabAbre,
            l.sab_fecha_prop AS sabFecha, l.dom_abre AS domAbre
       FROM lojas l
       LEFT JOIN resumo_lojas r ON r.loja = l.nome
      WHERE l.id = ?`,
    [dados.lojaId]
  )[0]

  if (!loja) throw new Error('Loja não encontrada.')
  if (!loja.volante || loja.volante !== dados.grupo) {
    throw new Error('Esta loja não pertence ao grupo de volante escolhido.')
  }

  const aberta =
    dia === 'Dom'
      ? horarioValido(loja.domAbre)
      : dia === 'Sáb'
        ? horarioValido(loja.sabAbre) && horarioValido(loja.sabFecha)
        : horarioValido(loja.segFecha)
  if (!aberta) throw new Error(`A loja está fechada na ${dia}. Escolha um dia de funcionamento.`)

  const ocupada = consultar<{ loja: string }>(
    `SELECT l.nome AS loja
       FROM volantes_alocacoes a
       JOIN lojas l ON l.id = a.loja_id
      WHERE a.volante_grupo = ? AND a.semana = ? AND a.dia = ?`,
    [dados.grupo, semana, dia]
  )[0]

  if (ocupada) {
    if (ocupada.loja === loja.nome) return // já está exatamente nesta loja/dia
    throw new Error(
      `O ${dados.grupo} já está alocado em ${ocupada.loja} na ${dia}. ` +
        'Remova a alocação antes de trocar de loja.'
    )
  }

  const usados = Number(
    consultar<{ total: number }>(
      `SELECT COUNT(*) AS total FROM volantes_alocacoes
        WHERE volante_grupo = ? AND semana = ?`,
      [dados.grupo, semana]
    )[0]?.total ?? 0
  )
  if (usados >= LIMITE_DIAS) {
    throw new Error(
      `O ${dados.grupo} já trabalhou ${LIMITE_DIAS} dias nesta semana. ` +
        'Remova uma alocação antes de adicionar outra.'
    )
  }

  executar('BEGIN')
  try {
    executar(
      `INSERT INTO volantes_alocacoes (volante_grupo, semana, dia, loja_id, observacao)
       VALUES (?, ?, ?, ?, ?)`,
      [dados.grupo, semana, dia, dados.lojaId, dados.observacao?.trim() || null]
    )
    executar('COMMIT')
  } catch (erro) {
    executar('ROLLBACK')
    throw erro
  }
  salvar()
}

export function removerVolante(grupo: string, semana: number, dia: string): void {
  if (!DIAS_VOLANTE.includes(dia)) throw new Error('Dia da semana inválido.')
  executar('DELETE FROM volantes_alocacoes WHERE volante_grupo = ? AND semana = ? AND dia = ?', [
    grupo,
    Math.round(Number(semana)),
    dia
  ])
  salvar()
}

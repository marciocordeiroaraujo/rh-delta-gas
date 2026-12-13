/** Consultas das férias planejadas e das ausências (férias em curso, afastamentos). */
import { consultar } from '../database'
import type { AusenciaLista, FeriasLista, FiltroAusencias, FiltroFerias } from '../../preload/tipos'

export function listarFerias(filtro: FiltroFerias = {}): FeriasLista[] {
  const condicoes: string[] = []
  const params: unknown[] = []

  if (filtro.busca) {
    condicoes.push('(c.nome LIKE ? OR l.nome LIKE ?)')
    params.push(`%${filtro.busca}%`, `%${filtro.busca}%`)
  }
  if (filtro.urgencia === 'urgente' || filtro.urgencia === 'ok') {
    condicoes.push("IIF(IFNULL(f.urgencia, '') <> '', 'urgente', 'ok') = ?")
    params.push(filtro.urgencia)
  }

  const onde = condicoes.length ? ` WHERE ${condicoes.join(' AND ')}` : ''
  return consultar<FeriasLista>(
    `SELECT f.id, c.nome AS colaborador, l.nome AS loja, l.regional,
            f.admissao, f.fim_periodo_aquisitivo AS fimPeriodoAquisitivo,
            f.prazo_limite AS prazoLimite, f.inicio_sugerido AS inicioSugerido,
            f.cobertura, f.urgencia, f.observacao
       FROM ferias f
       JOIN colaboradores c ON c.id = f.colaborador_id
       JOIN lojas l ON l.id = c.loja_id
       ${onde}
      ORDER BY (f.prazo_limite IS NULL), f.prazo_limite, l.nome, c.nome`,
    params
  )
}

const ROTULOS_AUSENCIA: Record<string, string> = {
  Ferias: 'Férias',
  Afastado: 'Afastado',
  Desligado: 'Desligado'
}

export function listarAusencias(filtro: FiltroAusencias = {}): AusenciaLista[] {
  const condicoes: string[] = []
  const params: unknown[] = []

  if (filtro.busca) {
    condicoes.push('(c.nome LIKE ? OR l.nome LIKE ?)')
    params.push(`%${filtro.busca}%`, `%${filtro.busca}%`)
  }
  if (filtro.tipo) {
    condicoes.push('a.tipo = ?')
    params.push(filtro.tipo)
  }

  const onde = condicoes.length ? ` WHERE ${condicoes.join(' AND ')}` : ''
  const linhas = consultar<AusenciaLista>(
    `SELECT a.id, c.nome AS colaborador, l.nome AS loja, l.regional,
            a.tipo, a.descricao, a.inicio, a.fim
       FROM ausencias a
       JOIN colaboradores c ON c.id = a.colaborador_id
       JOIN lojas l ON l.id = c.loja_id
       ${onde}
      ORDER BY a.tipo, l.nome, c.nome`,
    params
  )
  return linhas.map((linha) => ({
    ...linha,
    tipo: ROTULOS_AUSENCIA[linha.tipo] ?? linha.tipo
  }))
}

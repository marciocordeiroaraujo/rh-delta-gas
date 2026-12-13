/** Consulta de colaboradores (com loja, cargo, sexo e código de turno). */
import { consultar } from '../database'
import type { ColaboradorLista, FiltroColaboradores } from '../../preload/tipos'
import { normalizarGrupoPlantao } from './grupoPlantao'

interface LinhaBruta {
  id: number
  nome: string
  cargo: string | null
  sexo: string | null
  situacao: string | null
  loja: string
  lojaId: number
  regional: string | null
  codigoTurno: string | null
  regime: string | null
  ausenciaTipo: string | null
  feriasUrgencia: string | null
  grupoPlantao: 'Par' | 'Ímpar' | null
}

export function listarColaboradores(filtro: FiltroColaboradores = {}): ColaboradorLista[] {
  const condicoes: string[] = []
  const params: unknown[] = []

  if (filtro.busca) {
    condicoes.push(
      '(c.nome LIKE ? OR l.nome LIKE ? OR c.cargo LIKE ? OR IFNULL(r.codigo_blocos, "") LIKE ?' +
        ' OR IFNULL(c.situacao, "") LIKE ?)'
    )
    const termo = `%${filtro.busca}%`
    params.push(termo, termo, termo, termo, termo)
  }
  if (filtro.sexo === 'M' || filtro.sexo === 'F') {
    condicoes.push('c.sexo = ?')
    params.push(filtro.sexo)
  }

  const onde = condicoes.length ? ` WHERE ${condicoes.join(' AND ')}` : ''
  const sql = `
    SELECT c.id, c.nome, c.cargo, c.sexo, c.situacao,
           c.limite_semanal AS limiteSemanal,
           c.dias_bloqueados AS diasBloqueados,
           c.observacao_regras AS observacaoRegras,
           c.grupo_plantao AS grupoPlantao,
           l.nome AS loja, l.id AS lojaId, l.regional,
           r.codigo_blocos AS codigoTurno, r.regime,
           (SELECT a.tipo FROM ausencias a
             WHERE a.colaborador_id = c.id
             ORDER BY a.id DESC LIMIT 1) AS ausenciaTipo,
           (SELECT f.urgencia FROM ferias f
             WHERE f.colaborador_id = c.id
             ORDER BY f.id LIMIT 1) AS feriasUrgencia
      FROM colaboradores c
      JOIN lojas l ON l.id = c.loja_id
      LEFT JOIN regras_horario r ON r.colaborador_id = c.id
      ${onde}
     ORDER BY l.regional, l.nome, c.nome`

  return consultar<LinhaBruta>(sql, params)
    .map((c) => ({
      id: c.id,
      nome: c.nome,
      cargo: c.cargo,
      sexo: c.sexo,
      situacao: c.situacao,
      situacaoGrupo: grupoSituacao(c.situacao, c.ausenciaTipo),
      loja: c.loja,
      lojaId: c.lojaId,
      regional: c.regional ?? '—',
      codigoTurno: c.codigoTurno,
      regime: c.regime,
      feriasUrgencia: c.feriasUrgencia,
      grupoPlantao: normalizarGrupoPlantao(c.grupoPlantao)
    }))
    .filter((c) => !filtro.situacao || c.situacaoGrupo === filtro.situacao)
}

/** Resume o texto livre da folha em um grupo simples para filtro e etiqueta. */
export function grupoSituacao(situacao: string | null, ausenciaTipo: string | null): string {
  const texto = (situacao ?? '').trim()

  if (ausenciaTipo === 'Ferias' || /^f[ée]rias/i.test(texto)) return 'Férias'
  if (ausenciaTipo === 'Afastado' || /^(afastado|licen[çc]a)/i.test(texto)) return 'Afastado'
  if (ausenciaTipo === 'Desligado' || /^desligado|^n[ãa]o consta/i.test(texto)) {
    return /^n[ãa]o consta/i.test(texto) ? 'Não consta na folha' : 'Desligado'
  }
  if (/^retornou/i.test(texto)) return 'Retornou de licença'
  if (/^ativo/i.test(texto)) return 'Ativo'
  return 'Outro'
}

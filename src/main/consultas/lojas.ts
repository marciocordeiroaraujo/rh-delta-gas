/** Consultas de lojas e regionais. */
import { consultar } from '../database'
import type { FiltroLojas, LojaLista } from '../../preload/tipos'

interface LinhaBruta {
  id: number
  nome: string
  regional: string | null
  segAbre: string | null
  segFecha: string | null
  sabAbre: string | null
  sabFecha: string | null
  domAbre: string | null
  domFecha: string | null
  almocoTexto: string | null
  volante: string | null
  ativos: number | null
  emRodizio: number | null
  contratacoes: number | null
  minimo: number | null
  afastados: number | null
  feriasUrgentes: number | null
  minColaboradores: number | null
  observacaoRegra: string | null
  colaboradores: number
  volanteLojas: number | null
}

const SELECT_BASE = `
  SELECT l.id, l.nome, l.regional,
         l.seg_abre_prop  AS segAbre,  l.seg_fecha_prop AS segFecha,
         l.sab_abre_prop  AS sabAbre,  l.sab_fecha_prop AS sabFecha,
         l.dom_abre       AS domAbre,  l.dom_fecha      AS domFecha,
         l.almoco_loja    AS almocoTexto,
         l.min_colaboradores AS minColaboradores,
         l.observacao_regra  AS observacaoRegra,
         r.volante, r.ativos, r.em_rodizio AS emRodizio,
         r.contratacoes_cobertura AS contratacoes,
         r.minimo_recomendado     AS minimo,
         r.afastados, r.ferias_urgentes AS feriasUrgentes,
         (SELECT COUNT(*) FROM colaboradores c WHERE c.loja_id = l.id) AS colaboradores,
         (SELECT COUNT(*) FROM resumo_lojas r2
           WHERE r2.volante = r.volante AND r2.volante IS NOT NULL) AS volanteLojas
    FROM lojas l
    LEFT JOIN resumo_lojas r ON r.loja = l.nome`

export function listarRegionais(): string[] {
  return consultar<{ regional: string }>(
    `SELECT DISTINCT regional FROM lojas WHERE regional IS NOT NULL ORDER BY regional`
  ).map((r) => r.regional)
}

export function listarLojas(filtro: FiltroLojas = {}): LojaLista[] {
  const condicoes: string[] = []
  const params: unknown[] = []

  if (filtro.regional) {
    condicoes.push('l.regional = ?')
    params.push(filtro.regional)
  }
  if (filtro.busca) {
    condicoes.push('(l.nome LIKE ? OR l.regional LIKE ?)')
    params.push(`%${filtro.busca}%`, `%${filtro.busca}%`)
  }

  const onde = condicoes.length ? ` WHERE ${condicoes.join(' AND ')}` : ''
  const sql = `${SELECT_BASE}${onde} ORDER BY l.regional, l.nome`
  return consultar<LinhaBruta>(sql, params).map(mapearLoja)
}

export function obterLoja(id: number): LojaLista | null {
  const linhas = consultar<LinhaBruta>(`${SELECT_BASE} WHERE l.id = ?`, [id])
  return linhas.length ? mapearLoja(linhas[0]) : null
}

/** Um horário só conta como "aberto" se for realmente um horário (ex.: 07:00). */
export function horarioValido(valor: string | null): boolean {
  return !!valor && /^\d{2}:\d{2}$/.test(valor)
}

function mapearLoja(l: LinhaBruta): LojaLista {
  const almocoTexto = l.almocoTexto ?? '—'
  return {
    id: l.id,
    nome: l.nome,
    regional: l.regional ?? '—',
    segAbre: l.segAbre,
    segFecha: l.segFecha,
    sabAbre: l.sabAbre,
    sabFecha: l.sabFecha,
    domAbre: l.domAbre,
    domFecha: l.domFecha,
    fechaAlmoco: /^fecha/i.test(almocoTexto),
    almocoTexto,
    volante: l.volante,
    abreDomingo: horarioValido(l.domAbre),
    ativos: l.ativos ?? null,
    afastados: l.afastados ?? null,
    feriasUrgentes: l.feriasUrgentes ?? null,
    minColaboradores: Number(l.minColaboradores ?? 1) || 1,
    observacaoRegra: l.observacaoRegra,
    colaboradores: Number(l.colaboradores ?? 0),
    emRodizio: l.emRodizio ?? null,
    contratacoes: l.contratacoes ?? null,
    minimo: l.minimo ?? null,
    volanteLojas: l.volanteLojas ?? undefined
  }
}

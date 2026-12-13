/** Lê os parâmetros de negócio da tabela `premissas` para o motor de regras. */
import { consultar } from '../database'
import type { ParametrosRh } from '../../preload/tipos'

interface PremissaBruta {
  parametro: string
  valor_num: number | null
  valor_texto: string | null
}

const PADRAO: ParametrosRh = {
  jornadaSemanal: 42,
  cargaDiariaPadrao: 8.4,
  custoContratacao: 2851.17,
  interjornadaHoras: 11,
  adicionalHoraExtra: 0.5,
  divisorSalarioHora: 210
}

export function obterParametros(): ParametrosRh {
  const linhas = consultar<PremissaBruta>(
    'SELECT parametro, valor_num, valor_texto FROM premissas ORDER BY ordem'
  )

  const numero = (padraoTeste: RegExp): number | null => {
    const linha = linhas.find((l) => padraoTeste.test(l.parametro))
    if (!linha) return null
    if (linha.valor_num !== null && Number.isFinite(linha.valor_num)) return linha.valor_num
    const achado = (linha.valor_texto ?? '').match(/(\d+(?:[.,]\d+)?)/)
    return achado ? Number(achado[1].replace(',', '.')) : null
  }

  const jornadaSemanal = numero(/jornada semanal m[áa]xima/i) ?? PADRAO.jornadaSemanal
  const interjornadaHoras = numero(/^interjornada/i) ?? PADRAO.interjornadaHoras

  return {
    jornadaSemanal,
    cargaDiariaPadrao:
      jornadaSemanal > 0 ? Math.round((jornadaSemanal / 5) * 100) / 100 : PADRAO.cargaDiariaPadrao,
    custoContratacao: numero(/custo mensal de 1 contrata/i) ?? PADRAO.custoContratacao,
    interjornadaHoras,
    adicionalHoraExtra: numero(/adicional de hora extra/i) ?? PADRAO.adicionalHoraExtra,
    divisorSalarioHora: numero(/divisor do sal[áa]rio-hora/i) ?? PADRAO.divisorSalarioHora
  }
}

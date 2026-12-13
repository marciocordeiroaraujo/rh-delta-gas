/**
 * Interpretação da coluna "Situação" da folha de pagamento
 * (férias em curso, afastamentos e desligamentos).
 */

export interface AusenciaLida {
  tipo: 'Ferias' | 'Afastado' | 'Desligado'
  descricao: string
  inicio: string | null
  fim: string | null
}

function datasBr(situacao: string): string[] {
  return [...situacao.matchAll(/(\d{2})\/(\d{2})\/(\d{4})/g)].map((m) => `${m[3]}-${m[2]}-${m[1]}`)
}

export function lerAusencia(situacao: string | null): AusenciaLida | null {
  if (!situacao) return null
  const datas = datasBr(situacao)
  if (/^f[ée]rias/i.test(situacao)) {
    return { tipo: 'Ferias', descricao: situacao, inicio: datas[0] ?? null, fim: datas[1] ?? null }
  }
  if (/^afastad/i.test(situacao)) {
    return {
      tipo: 'Afastado',
      descricao: situacao,
      inicio: datas[0] ?? null,
      fim: datas[1] ?? null
    }
  }
  if (/^desligad/i.test(situacao)) {
    return { tipo: 'Desligado', descricao: situacao, inicio: null, fim: datas[0] ?? null }
  }
  return null
}

/** Separa os dois dias de folga de um texto como "Dom + Seg" ou "Qui + Sex (trab. Dom)". */
export function diasDeFolga(textoFolga: string): {
  primeiro: string | null
  segundo: string | null
} {
  const limpo = textoFolga.replace(/\(.*?\)/g, ' ')
  const achados = limpo.match(/\b(Seg|Ter|Qua|Qui|Sex|Sáb|Dom)\b/g) ?? []
  return { primeiro: achados[0] ?? null, segundo: achados[1] ?? null }
}

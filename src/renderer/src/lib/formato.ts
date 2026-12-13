/** Formatação de números e datas no padrão brasileiro. */

export function formatarNumero(valor: number | null | undefined): string {
  if (valor === null || valor === undefined || Number.isNaN(valor)) return '—'
  return new Intl.NumberFormat('pt-BR').format(valor)
}

export function formatarDataHora(iso: string | null | undefined): string {
  if (!iso) return '—'
  const data = new Date(iso)
  if (Number.isNaN(data.getTime())) return iso
  return data.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
}

export function formatarData(iso: string | null | undefined): string {
  if (!iso) return '—'
  const data = new Date(iso)
  if (Number.isNaN(data.getTime())) return iso
  return data.toLocaleDateString('pt-BR')
}

export function nomeDoArquivo(caminho: string): string {
  const partes = caminho.split(/[\\/]/)
  return partes[partes.length - 1] || caminho
}

/** Faixa de funcionamento; horários vazios significam loja fechada. */
export function faixaHorario(abre: string | null, fecha: string | null): string {
  if (!abre || !fecha) return 'Fechado'
  return `${abre}–${fecha}`
}

/** Remove acentos e caixa para buscas simples no lado da interface. */
export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

/** Fase 9B — textos e formatação da licença (sem React, para o lint de fast-refresh). */
import type { AssinaturaResumo } from '../../../../preload/tipos'

/** Converte 'AAAA-MM-DD' em 'dd/mm/aaaa'. */
export function formatarVencimento(iso: string | null): string {
  if (!iso) return '—'
  const [ano, mes, dia] = iso.split('-')
  return dia && mes && ano ? `${dia}/${mes}/${ano}` : iso
}

/** Texto curto do selo: “Modo teste · 12 dias”, “Mensal · 23 dias”… */
export function textoDoPrazo(assinatura: AssinaturaResumo | null): string {
  if (!assinatura) return 'Sem licença cadastrada'
  const dias = assinatura.diasRestantes
  const rotuloDia = `${dias} ${dias === 1 ? 'dia' : 'dias'}`
  switch (assinatura.status) {
    case 'teste':
      return `Modo teste · ${rotuloDia}`
    case 'ativa':
      return `Mensal · ${rotuloDia}`
    case 'vencida':
      return 'Assinatura vencida'
    case 'cancelada':
      return 'Assinatura cancelada'
    default:
      return 'Aguardando liberação'
  }
}

/** Cor do selo conforme o status. */
export function corDoPrazo(assinatura: AssinaturaResumo | null): string {
  switch (assinatura?.status) {
    case 'teste':
      return 'bg-amber-50 text-amber-800 border-amber-200'
    case 'ativa':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200'
    case 'vencida':
    case 'cancelada':
      return 'bg-rose-50 text-rose-700 border-rose-200'
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200'
  }
}

/** Dica (tooltip) do selo: modo, valor e vencimento. */
export function dicaDoPrazo(assinatura: AssinaturaResumo | null): string {
  if (!assinatura) return 'Fale com o suporte para liberar sua conta'
  const valor = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
    assinatura.valorCentavos / 100
  )
  const origem =
    assinatura.modo === 'teste' ? 'Acesso liberado manualmente' : `Plano mensal ${valor}`
  const vencimento = assinatura.venceEm
    ? ` · vence em ${formatarVencimento(assinatura.venceEm)}`
    : ''
  return `${origem}${vencimento}`
}

import { useMemo, useState } from 'react'
import { AlertTriangle, CalendarClock, RefreshCw, X } from 'lucide-react'
import type { EscalaSemana, LinhaEscala, ParametrosRh } from '../../../../preload/tipos'
import { DIAS_SEMANA, estaAusente, type ResultadoAuditoria } from '../../utils/tiposAuditoria'
import {
  simularAlteracao,
  type PreviaImpacto,
  type SolicitacaoRebalanceamento
} from '../../utils/rebalanceador'
import { gerarAvisosWhatsapp, type AvisoWhatsapp } from '../../utils/avisos'
import CamposAlteracao, { AbasModo, type ModoAlteracao } from './CamposAlteracao'
import PreviaImpactoCard from './PreviaImpactoCard'

interface Props {
  escala: EscalaSemana
  parametros: ParametrosRh
  auditoria: ResultadoAuditoria
  linha: LinhaEscala
  dia: number
  /** Aba inicial (usado pelos comandos rápidos da Visão Geral). */
  modoInicial?: ModoAlteracao
  motivoInicial?: string
  onFechar: () => void
  onSalvo: (avisos: AvisoWhatsapp[]) => void
}

const indicesCom = (linha: LinhaEscala, status: string): number[] =>
  linha.dias.map((celula, indice) => (celula.status === status ? indice : -1)).filter((i) => i >= 0)

const indiceDeTrabalho = (linha: LinhaEscala): number => {
  const indice = linha.dias.findIndex(
    (celula) => celula.status === 'trabalho' || celula.status === 'plantao'
  )
  return indice >= 0 ? indice : 0
}

export default function ModalAlteracao({
  escala,
  parametros,
  auditoria,
  linha,
  dia,
  modoInicial,
  motivoInicial,
  onFechar,
  onSalvo
}: Props): React.JSX.Element {
  const ehFolga = linha.dias[dia].status === 'folga'
  const diasFolga = indicesCom(linha, 'folga')
  const diasTrabalho = linha.dias
    .map((celula, indice) =>
      celula.status === 'trabalho' || celula.status === 'plantao' ? indice : -1
    )
    .filter((indice) => indice >= 0)

  const [modo, setModo] = useState<ModoAlteracao>(modoInicial ?? (ehFolga ? 'mover' : 'ausencia'))
  const [diaOrigem, setDiaOrigem] = useState<number>(ehFolga ? dia : (diasFolga[0] ?? dia))
  const [diaDestino, setDiaDestino] = useState<number>(ehFolga ? indiceDeTrabalho(linha) : dia)
  const [colegaId, setColegaId] = useState<number | null>(null)
  const [diaFolgaColega, setDiaFolgaColega] = useState<number>(-1)
  const [motivo, setMotivo] = useState(motivoInicial ?? '')
  const [previa, setPrevia] = useState<PreviaImpacto | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const colegas = useMemo(
    () =>
      escala.linhas.filter(
        (outra) =>
          outra.colaboradorId !== linha.colaboradorId &&
          !estaAusente(outra.situacao, outra.ausencia) &&
          (outra.dias[dia].status === 'trabalho' || outra.dias[dia].status === 'plantao')
      ),
    [escala, linha, dia]
  )

  const colega = colegas.find((c) => c.colaboradorId === colegaId) ?? null
  const folgasColega = (colega?.folgas ?? [])
    .map((nome) => ({ nome, indice: DIAS_SEMANA.indexOf(nome) }))
    .filter((item) => item.indice >= 0)

  const limparPrevia = (): void => setPrevia(null)

  const solicitacao = (): SolicitacaoRebalanceamento | null => {
    const motivoTexto = motivo.trim() || 'Ajuste solicitado pelo RH'
    if (modo === 'ausencia') {
      if (linha.dias[dia].status === 'folga') return null
      return { tipo: 'ausencia', colaboradorId: linha.colaboradorId, dia, motivo: motivoTexto }
    }
    if (modo === 'mover') {
      if (diaOrigem === diaDestino) return null
      if (linha.dias[diaOrigem]?.status !== 'folga') return null
      if (linha.dias[diaDestino]?.status === 'folga') return null
      return {
        tipo: 'mover_folga',
        colaboradorId: linha.colaboradorId,
        diaOrigem,
        diaDestino,
        motivo: motivoTexto
      }
    }
    if (colegaId === null || diaFolgaColega < 0) return null
    return {
      tipo: 'trocar_folga',
      colaboradorId: linha.colaboradorId,
      diaFolga: dia,
      comColaboradorId: colegaId,
      diaFolgaColega,
      motivo: motivoTexto
    }
  }

  const simular = (): void => {
    const pedido = solicitacao()
    if (!pedido) {
      setErro('Escolha os dias e o colega para poder simular a alteração.')
      setPrevia(null)
      return
    }
    setErro(null)
    setPrevia(simularAlteracao(escala, parametros, pedido, auditoria))
  }

  const confirmar = async (): Promise<void> => {
    if (!previa) return
    setSalvando(true)
    setErro(null)
    try {
      const resultado = await window.api.aplicarAlteracoes(previa.aplicacao)
      if (!resultado.ok) throw new Error('O banco não confirmou a gravação.')
      onSalvo(gerarAvisosWhatsapp(escala, previa.alteracoes))
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e))
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Alterar escala"
        className="my-6 w-full max-w-2xl rounded-xl bg-white shadow-xl"
      >
        <header className="flex items-start gap-2 border-b border-slate-200 px-4 py-3">
          <CalendarClock size={16} className="mt-0.5 text-blue-600" />
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-bold text-slate-800">Alterar escala / trocar folga</h2>
            <p className="truncate text-xs text-slate-500">
              {linha.nome} · {DIAS_SEMANA[dia]} · Semana {escala.semana} · {escala.loja.nome}
            </p>
          </div>
          <button
            type="button"
            onClick={onFechar}
            className="rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            aria-label="Fechar"
          >
            <X size={16} />
          </button>
        </header>

        <div className="space-y-3 p-4">
          <AbasModo
            modo={modo}
            ehFolga={ehFolga}
            onModo={(valor) => {
              setModo(valor)
              limparPrevia()
            }}
          />

          <CamposAlteracao
            modo={modo}
            linha={linha}
            dia={dia}
            diasFolga={diasFolga}
            diasTrabalho={diasTrabalho}
            diaOrigem={diaOrigem}
            diaDestino={diaDestino}
            onOrigem={(valor) => {
              setDiaOrigem(valor)
              limparPrevia()
            }}
            onDestino={(valor) => {
              setDiaDestino(valor)
              limparPrevia()
            }}
            colegas={colegas}
            colegaId={colegaId}
            onColega={(id) => {
              setColegaId(id)
              const escolhido = colegas.find((c) => c.colaboradorId === id)
              const primeira = escolhido?.folgas
                .map((nome) => DIAS_SEMANA.indexOf(nome))
                .find((indice) => indice >= 0)
              setDiaFolgaColega(primeira ?? -1)
              limparPrevia()
            }}
            folgasColega={folgasColega}
            diaFolgaColega={diaFolgaColega}
            onDiaFolgaColega={(valor) => {
              setDiaFolgaColega(valor)
              limparPrevia()
            }}
            motivo={motivo}
            onMotivo={(texto) => {
              setMotivo(texto)
              limparPrevia()
            }}
          />

          {erro ? (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              <AlertTriangle size={13} className="mt-0.5 shrink-0" />
              {erro}
            </div>
          ) : null}

          {previa ? (
            <PreviaImpactoCard
              previa={previa}
              salvando={salvando}
              onConfirmar={() => void confirmar()}
              onCancelar={onFechar}
            />
          ) : (
            <button
              type="button"
              onClick={simular}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-blue-700"
            >
              <RefreshCw size={13} />
              Simular alteração
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

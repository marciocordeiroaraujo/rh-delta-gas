import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  ClipboardPlus,
  Loader2,
  RefreshCw,
  Repeat
} from 'lucide-react'
import type { ColaboradorLista, LojaLista, ParametrosRh } from '../../../../preload/tipos'
import {
  contarEmergencias,
  limparCacheContagens,
  type ContagemEmergencia
} from '../../utils/contagemEmergencias'
import { hojeIso, intervaloDaSemana, segundaDaSemanaNaVolta, segundaFeira } from '../../utils/ciclo'
import { formatarNumero } from '../../lib/formato'
import Seletor from '../ui/Seletor'
import CardsResumo, { type DestinoResumo } from '../visao/CardsResumo'
import ListaLojasAtencao, { type FiltroAtencao, type LojaAtencao } from '../visao/ListaLojasAtencao'
import ModalAcaoRapida from '../visao/ModalAcaoRapida'

const SEMANAS = [1, 2, 3, 4, 5, 6]

interface Props {
  onAbrirEscala: (lojaId: number, semana: number) => void
  onAbrirAba: (destino: DestinoResumo) => void
}

export default function PaginaVisaoGeral({ onAbrirEscala, onAbrirAba }: Props): React.JSX.Element {
  const [semana, setSemana] = useState(1)
  const [regional, setRegional] = useState('')
  const [regionais, setRegionais] = useState<string[]>([])
  const [lojas, setLojas] = useState<LojaLista[]>([])
  const [parametros, setParametros] = useState<ParametrosRh | null>(null)
  const [colaboradores, setColaboradores] = useState<ColaboradorLista[]>([])
  const [contagens, setContagens] = useState<Record<number, ContagemEmergencia>>({})
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)
  const [filtro, setFiltro] = useState<FiltroAtencao>('problemas')
  const [acao, setAcao] = useState<'ausencia' | 'folga' | null>(null)
  const [recarregar, setRecarregar] = useState(0)
  /** Início do ciclo (segunda da Semana 1) para mostrar as datas das semanas. */
  const [inicioCiclo, setInicioCiclo] = useState<string | null>(null)
  /** Lista "lojas que precisam de atenção" aberta ou recolhida. */
  const [mostrarAtencao, setMostrarAtencao] = useState(true)

  useEffect(() => {
    let ativo = true
    Promise.all([
      window.api.regionais(),
      window.api.lojas(),
      window.api.colaboradores(),
      window.api.parametros(),
      window.api.inicioCiclo()
    ])
      .then(([listaRegionais, listaLojas, listaColaboradores, params, ciclo]) => {
        if (!ativo) return
        setRegionais(listaRegionais)
        setLojas(listaLojas)
        setColaboradores(listaColaboradores)
        setParametros(params)
        // Sem início de ciclo definido, sugere a segunda-feira desta semana
        // (mesma regra da Escala Visual) para as semanas mostrarem as datas.
        const base = ciclo ?? segundaFeira(hojeIso())
        setInicioCiclo(base)
        if (!ciclo) void window.api.definirInicioCiclo(base)
      })
      .catch((e) => {
        if (ativo) setErro(e instanceof Error ? e.message : String(e))
      })
    return () => {
      ativo = false
    }
  }, [])

  // Contagem de conflitos por loja (mesmo cache da Escala Visual, por semana).
  useEffect(() => {
    if (!lojas.length) return
    let ativo = true
    contarEmergencias(
      lojas.map((loja) => loja.id),
      semana
    )
      .then((resultado) => {
        if (ativo) setContagens(resultado)
      })
      .catch((e) => {
        if (ativo) setErro(e instanceof Error ? e.message : String(e))
      })
      .finally(() => {
        if (ativo) setCarregando(false)
      })
    return () => {
      ativo = false
    }
  }, [lojas, semana, recarregar])

  const lojasFiltradas = useMemo(
    () => (regional ? lojas.filter((loja) => loja.regional === regional) : lojas),
    [lojas, regional]
  )

  const atencao = useMemo<LojaAtencao[]>(
    () =>
      lojasFiltradas
        .map((loja) => {
          const contagem = contagens[loja.id]
          return {
            id: loja.id,
            nome: loja.nome,
            regional: loja.regional,
            criticos: contagem?.criticos ?? 0,
            alertas: contagem?.alertas ?? 0,
            principal: contagem?.principal ?? null
          }
        })
        .filter((loja) => filtro === 'todas' || loja.criticos > 0 || loja.alertas > 0)
        .sort(
          (a, b) =>
            b.criticos - a.criticos ||
            b.alertas - a.alertas ||
            a.nome.localeCompare(b.nome, 'pt-BR')
        ),
    [lojasFiltradas, contagens, filtro]
  )

  const criticas = lojasFiltradas.filter((loja) => (contagens[loja.id]?.criticos ?? 0) > 0).length
  const comAlertas = lojasFiltradas.filter((loja) => (contagens[loja.id]?.alertas ?? 0) > 0).length
  const lojasOk = lojasFiltradas.filter((loja) => {
    const contagem = contagens[loja.id]
    return contagem && contagem.criticos === 0 && contagem.alertas === 0
  }).length

  const colaboradoresFiltrados = regional
    ? colaboradores.filter((colaborador) => colaborador.regional === regional)
    : colaboradores
  const ativos = colaboradoresFiltrados.filter((c) => c.situacaoGrupo === 'Ativo').length
  const ausentes = colaboradoresFiltrados.filter(
    (c) => c.situacaoGrupo === 'Férias' || c.situacaoGrupo === 'Afastado'
  ).length

  const trocarSemana = (valor: number): void => {
    setCarregando(true)
    setSemana(valor)
  }

  const aposAcaoRapida = (): void => {
    limparCacheContagens()
    setCarregando(true)
    setRecarregar((valor) => valor + 1)
  }

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-[1fr_240px]">
          <div>
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Semana do ciclo de folgas
            </span>
            {inicioCiclo ? (
              <p className="mb-2 text-xs font-semibold text-slate-600">
                Semana {semana} · {intervaloDaSemana(segundaDaSemanaNaVolta(inicioCiclo, semana, hojeIso()))}
              </p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              {SEMANAS.map((valor) => {
                const segunda = inicioCiclo
                  ? segundaDaSemanaNaVolta(inicioCiclo, valor, hojeIso())
                  : null
                return (
                  <button
                    key={valor}
                    type="button"
                    onClick={() => trocarSemana(valor)}
                    title={segunda ? `Semana ${valor}: ${intervaloDaSemana(segunda)}` : undefined}
                    className={`rounded-lg border px-3 py-1.5 text-sm font-semibold transition ${
                      valor === semana
                        ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
                        : 'border-slate-300 bg-white text-slate-600 hover:border-blue-300 hover:text-blue-700'
                    }`}
                  >
                    <span className="block text-left">Semana {valor}</span>
                    {segunda ? (
                      <span
                        className={`block text-left text-[11px] font-normal ${
                          valor === semana ? 'text-white/80' : 'text-slate-400'
                        }`}
                      >
                        {intervaloDaSemana(segunda)}
                      </span>
                    ) : null}
                  </button>
                )
              })}
            </div>
          </div>
          <Seletor
            rotulo="Regional"
            valor={regional}
            onChange={setRegional}
            opcoes={[
              { valor: '', rotulo: `Todas as regionais (${regionais.length})` },
              ...regionais.map((nome) => ({ valor: nome, rotulo: nome }))
            ]}
          />
        </div>
      </section>

      {erro ? (
        <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4">
          <AlertTriangle className="mt-0.5 shrink-0 text-rose-600" size={18} />
          <p className="text-sm text-rose-700">{erro}</p>
        </div>
      ) : null}

      <CardsResumo
        totalLojas={lojasFiltradas.length}
        lojasOk={lojasOk}
        criticas={criticas}
        comAlertas={comAlertas}
        ativos={ativos}
        ausentes={ausentes}
        onAbrir={onAbrirAba}
      />

      <section className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
        <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
          Ações rápidas
        </span>
        <button
          type="button"
          onClick={() => setAcao('ausencia')}
          className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-rose-700"
        >
          <ClipboardPlus size={14} />
          Lançar Falta / Atestado Rápido
        </button>
        <button
          type="button"
          onClick={() => setAcao('folga')}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-blue-700"
        >
          <Repeat size={14} />
          Trocar Folga Rápido
        </button>
        <span className="ml-auto flex items-center gap-1 text-[11px] text-slate-400">
          {carregando ? (
            <>
              <Loader2 size={12} className="animate-spin" /> calculando conflitos…
            </>
          ) : (
            <>
              <RefreshCw size={12} /> {formatarNumero(atencao.length)} loja(s) na lista
            </>
          )}
        </span>
      </section>

      <ListaLojasAtencao
        lojas={atencao}
        filtro={filtro}
        onFiltro={setFiltro}
        onAbrir={(lojaId) => onAbrirEscala(lojaId, semana)}
        carregando={carregando}
        aberto={mostrarAtencao}
        onAlternar={() => setMostrarAtencao((valor) => !valor)}
      />

      {acao && parametros ? (
        <ModalAcaoRapida
          tipo={acao}
          semana={semana}
          parametros={parametros}
          onFechar={() => setAcao(null)}
          onConcluido={aposAcaoRapida}
        />
      ) : null}
    </div>
  )
}

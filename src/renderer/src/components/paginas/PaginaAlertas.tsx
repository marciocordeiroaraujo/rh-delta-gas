/** Página de Alertas / Emergências críticas: mostra exatamente quais são os sinais da semana. */
import { useEffect, useMemo, useState } from 'react'
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ListChecks,
  Loader2,
  RefreshCw
} from 'lucide-react'
import type { LojaLista } from '../../../../preload/tipos'
import { formatarNumero } from '../../lib/formato'
import {
  contarEmergencias,
  limparCacheContagens,
  type ContagemEmergencia
} from '../../utils/contagemEmergencias'
import { ROTULOS_TIPO, type SinalEmergencia } from '../../utils/tiposAuditoria'
import Seletor from '../ui/Seletor'

type TipoAlerta = 'todos' | 'critico' | 'alerta'

interface Props {
  tipoInicial: TipoAlerta
  onAbrirEscala: (lojaId: number, semana: number) => void
  /** Avisa o App quando o usuário troca a aba (para o menu acompanhar). */
  onMudarTipo?: (tipo: TipoAlerta) => void
}

interface Ponto {
  lojaId: number
  nome: string
  regional: string
  sinal: SinalEmergencia
}

const SEMANAS = [1, 2, 3, 4, 5, 6]
const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']

export default function PaginaAlertas({
  tipoInicial,
  onAbrirEscala,
  onMudarTipo
}: Props): React.JSX.Element {
  const [semana, setSemana] = useState(1)
  const [regional, setRegional] = useState('')
  const [regionais, setRegionais] = useState<string[]>([])
  const [lojas, setLojas] = useState<LojaLista[]>([])
  const [contagens, setContagens] = useState<Record<number, ContagemEmergencia>>({})
  const [tipo, setTipo] = useState<TipoAlerta>(tipoInicial)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)
  const [recarregar, setRecarregar] = useState(0)

  useEffect(() => {
    let ativo = true
    Promise.all([window.api.regionais(), window.api.lojas()])
      .then(([listaRegionais, listaLojas]) => {
        if (!ativo) return
        setRegionais(listaRegionais)
        setLojas(listaLojas)
      })
      .catch((e) => {
        if (ativo) setErro(e instanceof Error ? e.message : String(e))
      })
    return () => {
      ativo = false
    }
  }, [])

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

  const pontos = useMemo<Ponto[]>(
    () =>
      lojas
        .filter((loja) => !regional || loja.regional === regional)
        .flatMap((loja) =>
          (contagens[loja.id]?.sinais ?? []).map((sinal) => ({
            lojaId: loja.id,
            nome: loja.nome,
            regional: loja.regional,
            sinal
          }))
        )
        .sort(
          (a, b) =>
            a.nome.localeCompare(b.nome, 'pt-BR') ||
            a.sinal.titulo.localeCompare(b.sinal.titulo, 'pt-BR')
        ),
    [lojas, contagens, regional]
  )

  const criticos = pontos.filter((ponto) => ponto.sinal.severidade === 'critico')
  const alertas = pontos.filter((ponto) => ponto.sinal.severidade === 'alerta')
  const lista = tipo === 'critico' ? criticos : tipo === 'alerta' ? alertas : pontos
  const lojasEnvolvidas = new Set(lista.map((ponto) => ponto.lojaId)).size

  const trocarTipo = (novo: TipoAlerta): void => {
    setTipo(novo)
    onMudarTipo?.(novo)
  }

  const trocarSemana = (valor: number): void => {
    setCarregando(true)
    setSemana(valor)
  }

  const atualizar = (): void => {
    limparCacheContagens()
    setCarregando(true)
    setRecarregar((valor) => valor + 1)
  }

  const botaoTipo = (
    id: TipoAlerta,
    rotulo: string,
    total: number,
    Icone: typeof AlertTriangle
  ): React.JSX.Element => (
    <button
      type="button"
      onClick={() => trocarTipo(id)}
      className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
        tipo === id
          ? id === 'critico'
            ? 'bg-rose-600 text-white shadow-sm'
            : id === 'alerta'
              ? 'bg-amber-500 text-white shadow-sm'
              : 'bg-blue-600 text-white shadow-sm'
          : 'bg-white text-slate-600 hover:text-slate-800'
      }`}
    >
      <Icone size={15} />
      {rotulo}
      <span
        className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold ${
          tipo === id ? 'bg-white/20' : 'bg-slate-100 text-slate-600'
        }`}
      >
        {formatarNumero(total)}
      </span>
    </button>
  )
  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-[1fr_240px]">
          <div>
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Semana do ciclo de folgas
            </span>
            <div className="flex flex-wrap gap-2">
              {SEMANAS.map((valor) => (
                <button
                  key={valor}
                  type="button"
                  onClick={() => trocarSemana(valor)}
                  className={`rounded-lg border px-4 py-2 text-sm font-semibold transition ${
                    valor === semana
                      ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
                      : 'border-slate-300 bg-white text-slate-600 hover:border-blue-300 hover:text-blue-700'
                  }`}
                >
                  Semana {valor}
                </button>
              ))}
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

      <section className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-1.5 shadow-sm">
        {botaoTipo('todos', 'Todos os pontos', pontos.length, ListChecks)}
        {botaoTipo('critico', 'Emergências críticas', criticos.length, AlertOctagon)}
        {botaoTipo('alerta', 'Alertas de atenção', alertas.length, AlertTriangle)}
        <span className="ml-auto flex items-center gap-1 pr-2 text-[11px] text-slate-400">
          {carregando ? (
            <>
              <Loader2 size={12} className="animate-spin" /> analisando as lojas…
            </>
          ) : (
            <>
              <RefreshCw size={12} /> {formatarNumero(lojasEnvolvidas)} loja(s) ·{' '}
              {formatarNumero(lista.length)} ponto(s)
            </>
          )}
          <button
            type="button"
            onClick={atualizar}
            className="ml-2 rounded-lg border border-slate-300 px-2 py-1 text-[11px] font-bold text-slate-600 transition hover:bg-slate-50"
          >
            Recalcular
          </button>
        </span>
      </section>
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-2.5">
          {tipo === 'critico' ? (
            <AlertOctagon size={15} className="text-rose-500" />
          ) : tipo === 'alerta' ? (
            <AlertTriangle size={15} className="text-amber-500" />
          ) : (
            <ListChecks size={15} className="text-blue-500" />
          )}
          <h3 className="text-sm font-semibold text-slate-700">
            {tipo === 'critico'
              ? 'Emergências críticas da semana'
              : tipo === 'alerta'
                ? 'Alertas de atenção da semana'
                : 'Todos os pontos da semana'}
          </h3>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
            {formatarNumero(lista.length)}
          </span>
        </div>

        {carregando && lista.length === 0 ? (
          <p className="flex items-center gap-2 px-4 py-8 text-sm text-slate-500">
            <Loader2 size={15} className="animate-spin" /> Analisando a escala das lojas…
          </p>
        ) : lista.length === 0 ? (
          <div className="flex flex-col items-center gap-1 px-4 py-10 text-center">
            <CheckCircle2 size={22} className="text-emerald-500" />
            <p className="text-sm font-semibold text-emerald-700">
              {tipo === 'critico'
                ? 'Nenhuma emergência crítica'
                : tipo === 'alerta'
                  ? 'Nenhum alerta de atenção'
                  : 'Nenhum ponto de atenção'}
            </p>
            <p className="text-xs text-slate-500">
              Nenhuma loja desta seleção tem esse tipo de ponto na semana {semana}.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {lista.map((ponto) => (
              <li
                key={`${ponto.lojaId}-${ponto.sinal.id}`}
                className="flex flex-wrap items-start gap-3 px-4 py-3 hover:bg-slate-50/70"
              >
                <span
                  className={`mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    ponto.sinal.severidade === 'critico'
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-amber-100 text-amber-700'
                  }`}
                >
                  {ponto.sinal.severidade === 'critico' ? (
                    <AlertOctagon size={11} />
                  ) : (
                    <AlertTriangle size={11} />
                  )}
                  {ROTULOS_TIPO[ponto.sinal.tipo]}
                </span>

                <div className="min-w-[240px] flex-1">
                  <p className="text-sm font-semibold text-slate-800">{ponto.sinal.titulo}</p>
                  <p className="text-xs text-slate-600">{ponto.sinal.motivo}</p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {ponto.nome} · {ponto.regional}
                    {ponto.sinal.dia !== undefined ? ` · ${DIAS[ponto.sinal.dia]}` : ''}
                    {ponto.sinal.colaboradorNome ? ` · ${ponto.sinal.colaboradorNome}` : ''}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onAbrirEscala(ponto.lojaId, semana)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-bold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                >
                  Abrir Escala
                  <ArrowRight size={11} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

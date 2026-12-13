import { useEffect, useState } from 'react'
import { AlertTriangle, Loader2, Palmtree, UserMinus } from 'lucide-react'
import type { AusenciaLista, FeriasLista } from '../../../../preload/tipos'
import { formatarData, formatarNumero } from '../../lib/formato'
import CampoBusca from '../ui/CampoBusca'

const TH = 'px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500'

const CORES_AUSENCIA: Record<string, string> = {
  Férias: 'bg-amber-50 text-amber-700',
  Afastado: 'bg-rose-50 text-rose-700',
  Desligado: 'bg-slate-200 text-slate-600'
}

export default function ListaFeriasAusencias(): React.JSX.Element {
  const [busca, setBusca] = useState('')
  const [ferias, setFerias] = useState<FeriasLista[]>([])
  const [ausencias, setAusencias] = useState<AusenciaLista[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    let ativo = true
    const filtro = { busca: busca || undefined }
    const temporizador = setTimeout(() => {
      Promise.all([window.api.ferias(filtro), window.api.ausencias(filtro)])
        .then(([listaFerias, listaAusencias]) => {
          if (!ativo) return
          setFerias(listaFerias)
          setAusencias(listaAusencias)
          setErro(null)
        })
        .catch((e) => {
          if (ativo) setErro(e instanceof Error ? e.message : String(e))
        })
        .finally(() => {
          if (ativo) setCarregando(false)
        })
    }, 250)

    return () => {
      ativo = false
      clearTimeout(temporizador)
    }
  }, [busca])

  const buscar = (valor: string): void => {
    setCarregando(true)
    setBusca(valor)
  }

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <label className="block max-w-xl">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
            Buscar colaborador ou loja
          </span>
          <CampoBusca valor={busca} onChange={buscar} placeholder="Ex.: Sobral, Maria…" />
        </label>
        <p className="mt-3 text-xs text-slate-500">
          {carregando
            ? 'Consultando…'
            : `${formatarNumero(ferias.length)} férias planejada(s) · ${formatarNumero(ausencias.length)} ausência(s)`}
        </p>
      </section>

      {erro ? (
        <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4">
          <AlertTriangle className="mt-0.5 shrink-0 text-rose-600" size={18} />
          <p className="text-sm text-rose-700">{erro}</p>
        </div>
      ) : null}

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-2.5">
          <Palmtree size={15} className="text-slate-400" />
          <h3 className="text-sm font-semibold text-slate-700">Férias — planejamento sugerido</h3>
          {carregando ? <Loader2 size={14} className="animate-spin text-slate-400" /> : null}
        </div>
        <TabelaFerias ferias={ferias} carregando={carregando} />
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-2.5">
          <UserMinus size={15} className="text-slate-400" />
          <h3 className="text-sm font-semibold text-slate-700">
            Ausências — férias em curso, afastamentos e desligamentos
          </h3>
        </div>
        <TabelaAusencias ausencias={ausencias} carregando={carregando} />
      </section>
    </div>
  )
}

function TabelaFerias({
  ferias,
  carregando
}: {
  ferias: FeriasLista[]
  carregando: boolean
}): React.JSX.Element {
  return (
    <div className="max-h-[46vh] overflow-auto">
      <table className="w-full border-collapse text-sm">
        <thead className="sticky top-0 z-10 bg-slate-50">
          <tr>
            <th className={`${TH} min-w-[200px] bg-slate-50`}>Colaborador</th>
            <th className={`${TH} min-w-[140px]`}>Loja</th>
            <th className={`${TH} min-w-[100px]`}>Admissão</th>
            <th className={`${TH} min-w-[120px]`}>Prazo limite</th>
            <th className={`${TH} min-w-[120px]`}>Início sugerido</th>
            <th className={`${TH} min-w-[170px]`}>Cobertura</th>
            <th className={`${TH} min-w-[100px]`}>Urgência</th>
          </tr>
        </thead>
        <tbody>
          {ferias.length === 0 && !carregando ? (
            <tr>
              <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                Nenhuma férias planejada encontrada.
              </td>
            </tr>
          ) : (
            ferias.map((f) => (
              <tr key={f.id} className="border-t border-slate-100 hover:bg-slate-50/70">
                <td className="px-3 py-2 font-medium text-slate-800">{f.colaborador}</td>
                <td className="px-3 py-2 text-slate-600">
                  {f.loja}
                  <span className="block text-[10px] text-slate-400">{f.regional}</span>
                </td>
                <td className="px-3 py-2 text-slate-600">{formatarData(f.admissao)}</td>
                <td className="px-3 py-2 font-medium text-slate-700">
                  {formatarData(f.prazoLimite)}
                </td>
                <td className="px-3 py-2 text-slate-600">{formatarData(f.inicioSugerido)}</td>
                <td className="px-3 py-2 text-slate-600">{f.cobertura ?? '—'}</td>
                <td className="px-3 py-2">
                  {f.urgencia ? (
                    <span className="inline-block rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                      {f.urgencia}
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400">—</span>
                  )}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}

function TabelaAusencias({
  ausencias,
  carregando
}: {
  ausencias: AusenciaLista[]
  carregando: boolean
}): React.JSX.Element {
  return (
    <div className="max-h-[46vh] overflow-auto">
      <table className="w-full border-collapse text-sm">
        <thead className="sticky top-0 z-10 bg-slate-50">
          <tr>
            <th className={`${TH} min-w-[220px] bg-slate-50`}>Colaborador</th>
            <th className={`${TH} min-w-[150px]`}>Loja</th>
            <th className={`${TH} min-w-[100px]`}>Tipo</th>
            <th className={`${TH} min-w-[240px]`}>Descrição</th>
            <th className={`${TH} min-w-[110px]`}>Início</th>
            <th className={`${TH} min-w-[110px]`}>Fim</th>
          </tr>
        </thead>
        <tbody>
          {ausencias.length === 0 && !carregando ? (
            <tr>
              <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                Nenhuma ausência encontrada.
              </td>
            </tr>
          ) : (
            ausencias.map((a) => (
              <tr key={a.id} className="border-t border-slate-100 hover:bg-slate-50/70">
                <td className="px-3 py-2 font-medium text-slate-800">{a.colaborador}</td>
                <td className="px-3 py-2 text-slate-600">
                  {a.loja}
                  <span className="block text-[10px] text-slate-400">{a.regional}</span>
                </td>
                <td className="px-3 py-2">
                  <span
                    className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      CORES_AUSENCIA[a.tipo] ?? 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {a.tipo}
                  </span>
                </td>
                <td className="px-3 py-2 text-slate-600">{a.descricao ?? '—'}</td>
                <td className="px-3 py-2 text-slate-600">{formatarData(a.inicio)}</td>
                <td className="px-3 py-2 text-slate-600">{formatarData(a.fim)}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}

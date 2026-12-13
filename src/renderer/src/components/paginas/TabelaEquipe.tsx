import { useEffect, useState } from 'react'
import { AlertTriangle, Loader2, Pencil, UserMinus, Users } from 'lucide-react'
import { GRUPOS_SITUACAO, type ColaboradorLista } from '../../../../preload/tipos'
import { formatarNumero } from '../../lib/formato'
import CampoBusca from '../ui/CampoBusca'
import Seletor from '../ui/Seletor'

interface Props {
  onEditar?: (colaborador: ColaboradorLista) => void
  /** Abre a prévia de impacto para desligar/excluir a pessoa. */
  onRemover?: (colaborador: ColaboradorLista) => void
  /** Muda quando uma edição é salva (força recarregar a lista). */
  versao?: number
  /** Filtro inicial de situação; vazio = todas. */
  situacaoInicial?: string
}

const CORES: Record<string, string> = {
  Ativo: 'bg-emerald-50 text-emerald-700',
  Férias: 'bg-amber-50 text-amber-700',
  Afastado: 'bg-rose-50 text-rose-700',
  Desligado: 'bg-slate-200 text-slate-600',
  'Retornou de licença': 'bg-sky-50 text-sky-700',
  'Não consta na folha': 'bg-slate-100 text-slate-500',
  Outro: 'bg-slate-100 text-slate-500'
}

const TH = 'px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500'

export default function TabelaEquipe({
  onEditar,
  onRemover,
  versao = 0,
  situacaoInicial = ''
}: Props): React.JSX.Element {
  const [busca, setBusca] = useState('')
  const [sexo, setSexo] = useState('')
  const [situacao, setSituacao] = useState(situacaoInicial)
  const [lista, setLista] = useState<ColaboradorLista[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    let ativo = true
    const temporizador = setTimeout(() => {
      window.api
        .colaboradores({
          busca: busca || undefined,
          sexo: sexo || undefined,
          situacao: situacao || undefined
        })
        .then((dados) => {
          if (!ativo) return
          setLista(dados)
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
  }, [busca, sexo, situacao, versao])

  const buscar = (valor: string): void => {
    setCarregando(true)
    setBusca(valor)
  }

  const trocarSexo = (valor: string): void => {
    setCarregando(true)
    setSexo(valor)
  }

  const trocarSituacao = (valor: string): void => {
    setCarregando(true)
    setSituacao(valor)
  }

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-[1fr_150px_210px]">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Buscar
            </span>
            <CampoBusca
              valor={busca}
              onChange={buscar}
              placeholder="Nome, loja, cargo, turno ou situação…"
            />
          </label>
          <Seletor
            rotulo="Sexo"
            valor={sexo}
            onChange={trocarSexo}
            opcoes={[
              { valor: '', rotulo: 'Todos' },
              { valor: 'M', rotulo: 'Masculino' },
              { valor: 'F', rotulo: 'Feminino' }
            ]}
          />
          <Seletor
            rotulo="Situação"
            valor={situacao}
            onChange={trocarSituacao}
            opcoes={[
              { valor: '', rotulo: 'Todas as situações' },
              ...GRUPOS_SITUACAO.map((g) => ({ valor: g, rotulo: g }))
            ]}
          />
        </div>
        <p className="mt-3 text-xs text-slate-500">
          {carregando ? 'Consultando…' : `${formatarNumero(lista.length)} colaborador(es)`}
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
          <Users size={15} className="text-slate-400" />
          <h3 className="text-sm font-semibold text-slate-700">Colaboradores</h3>
          {carregando ? <Loader2 size={14} className="animate-spin text-slate-400" /> : null}
        </div>
        <Tabela lista={lista} carregando={carregando} onEditar={onEditar} onRemover={onRemover} />
      </section>
    </div>
  )
}

function Tabela({
  lista,
  carregando,
  onEditar,
  onRemover
}: {
  lista: ColaboradorLista[]
  carregando: boolean
  onEditar?: (colaborador: ColaboradorLista) => void
  onRemover?: (colaborador: ColaboradorLista) => void
}): React.JSX.Element {
  return (
    <div className="max-h-[62vh] overflow-auto">
      <table className="w-full border-collapse text-sm">
        <thead className="sticky top-0 z-10 bg-slate-50">
          <tr>
            <th className={`${TH} min-w-[200px] bg-slate-50`}>Nome</th>
            <th className={`${TH} min-w-[140px]`}>Loja</th>
            <th className={`${TH} min-w-[140px]`}>Cargo</th>
            <th className={`${TH} min-w-[60px]`}>Sexo</th>
            <th className={`${TH} min-w-[120px]`}>Situação</th>
            <th className={`${TH} min-w-[110px]`}>Turno</th>
            <th className={`${TH} min-w-[100px]`}>Férias</th>
            <th className={`${TH} min-w-[80px] text-center`}>Ações</th>
          </tr>
        </thead>
        <tbody>
          {lista.length === 0 && !carregando ? (
            <tr>
              <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                Nenhum colaborador encontrado com esses filtros.
              </td>
            </tr>
          ) : (
            lista.map((c) => (
              <tr key={c.id} className="border-t border-slate-100 hover:bg-slate-50/70">
                <td className="px-3 py-2 font-medium text-slate-800">{c.nome}</td>
                <td className="px-3 py-2 text-slate-600">
                  {c.loja}
                  <span className="block text-[10px] text-slate-400">{c.regional}</span>
                </td>
                <td className="px-3 py-2 text-slate-600">{c.cargo ?? '—'}</td>
                <td className="px-3 py-2 text-slate-600">{c.sexo ?? '—'}</td>
                <td className="px-3 py-2">
                  <span
                    className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      CORES[c.situacaoGrupo] ?? CORES.Outro
                    }`}
                    title={c.situacao ?? undefined}
                  >
                    {c.situacaoGrupo}
                  </span>
                </td>
                <td className="px-3 py-2 text-slate-600">
                  {c.codigoTurno ?? '—'}
                  {c.grupoPlantao ? (
                    <span className="ml-1 rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-indigo-700">
                      {c.grupoPlantao}
                    </span>
                  ) : null}
                </td>
                <td className="px-3 py-2">
                  {c.feriasUrgencia ? (
                    <span className="inline-block rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                      {c.feriasUrgencia}
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400">—</span>
                  )}
                </td>
                <td className="px-3 py-2">
                  <div className="flex items-center justify-center gap-1">
                    {onEditar ? (
                      <button
                        type="button"
                        onClick={() => onEditar(c)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2 py-1 text-[11px] font-bold text-slate-600 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                      >
                        <Pencil size={11} />
                        Editar
                      </button>
                    ) : null}
                    {onRemover ? (
                      <button
                        type="button"
                        onClick={() => onRemover(c)}
                        title="Desligar ou excluir este colaborador"
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2 py-1 text-[11px] font-bold text-rose-600 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
                      >
                        <UserMinus size={11} />
                        Remover
                      </button>
                    ) : null}
                    {!onEditar && !onRemover ? (
                      <span className="text-xs text-slate-400">—</span>
                    ) : null}
                  </div>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}

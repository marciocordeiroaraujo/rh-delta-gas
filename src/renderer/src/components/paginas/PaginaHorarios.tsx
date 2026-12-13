import { useEffect, useState } from 'react'
import { AlertTriangle, Clock, Loader2 } from 'lucide-react'
import type { BlocoPadrao } from '../../../../preload/tipos'

interface Grupo {
  titulo: string
  descricao: string
  filtro: (codigo: string) => boolean
}

const GRUPOS: Grupo[] = [
  {
    titulo: 'Turnos padrão (P00–P07)',
    descricao: 'Jornadas de 8h24 com dois períodos e 1h de almoço, usadas na maioria das lojas.',
    filtro: (c) => /^P0\d$/.test(c)
  },
  {
    titulo: 'Jornadas especiais (J6M, J6T e N1)',
    descricao: 'Telefonistas e jornadas de 6h; porteiro/vigia no regime 12x36 noturno.',
    filtro: (c) => ['J6M', 'J6T', 'N1'].includes(c)
  },
  {
    titulo: 'Aprendiz e estágio (E4/E6)',
    descricao: 'Jornadas reduzidas de 4h e 6h, no período da manhã ou da tarde.',
    filtro: (c) => c.startsWith('E4') || c.startsWith('E6')
  },
  {
    titulo: 'Sábado (SAB1–SAB4)',
    descricao: 'Turnos de sábado conforme o horário de fechamento da loja.',
    filtro: (c) => c.startsWith('SAB')
  },
  {
    titulo: 'Domingo e feriado (DOM1–DOM2)',
    descricao: 'Turnos para as lojas que abrem no domingo.',
    filtro: (c) => c.startsWith('DOM')
  }
]

const TH = 'px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500'

function periodo(entrada: string | null, saida: string | null): string {
  if (!entrada || !saida) return '—'
  return `${entrada}–${saida}`
}

function horasTexto(horas: number | null): string {
  if (horas === null || horas === undefined) return '—'
  const inteiras = Math.floor(horas)
  const minutos = Math.round((horas - inteiras) * 60)
  return `${inteiras}h${String(minutos).padStart(2, '0')}`
}

export default function PaginaHorarios(): React.JSX.Element {
  const [blocos, setBlocos] = useState<BlocoPadrao[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    let ativo = true
    window.api
      .blocos()
      .then((dados) => {
        if (!ativo) return
        setBlocos(dados)
        setErro(null)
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
  }, [])

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2">
          <Clock size={16} className="text-blue-600" />
          <h2 className="text-sm font-bold text-slate-800">Códigos de horário da escala ideal</h2>
          {carregando ? <Loader2 size={14} className="animate-spin text-slate-400" /> : null}
        </div>
        <p className="mt-1 text-sm text-slate-600">
          Cada código combina os períodos de trabalho de um dia. A escala usa o código do turno
          (P00–P07) junto com o de sábado (SAB1–SAB4) e, quando a loja abre, o de domingo
          (DOM1–DOM2). Exemplo: <strong>P01,SAB1,DOM1</strong>.
        </p>
        <p className="mt-2 text-xs text-slate-500">
          {blocos.length} blocos de horário cadastrados.
        </p>
      </section>

      {erro ? (
        <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4">
          <AlertTriangle className="mt-0.5 shrink-0 text-rose-600" size={18} />
          <p className="text-sm text-rose-700">{erro}</p>
        </div>
      ) : null}

      {GRUPOS.map((grupo) => {
        const itens = blocos.filter((b) => grupo.filtro(b.codigo))
        if (itens.length === 0) return null
        return <TabelaGrupo key={grupo.titulo} grupo={grupo} itens={itens} />
      })}
    </div>
  )
}

function TabelaGrupo({ grupo, itens }: { grupo: Grupo; itens: BlocoPadrao[] }): React.JSX.Element {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 px-4 py-2.5">
        <h3 className="text-sm font-semibold text-slate-700">{grupo.titulo}</h3>
        <p className="text-xs text-slate-500">{grupo.descricao}</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className={`${TH} min-w-[80px]`}>Código</th>
              <th className={`${TH} min-w-[200px]`}>Descrição</th>
              <th className={`${TH} min-w-[120px]`}>1º período</th>
              <th className={`${TH} min-w-[120px]`}>2º período</th>
              <th className={`${TH} min-w-[90px]`}>Horas/dia</th>
              <th className={`${TH} min-w-[80px] text-center`}>Pessoas</th>
              <th className={`${TH} min-w-[260px]`}>Onde aplica</th>
            </tr>
          </thead>
          <tbody>
            {itens.map((b) => (
              <tr key={b.codigo} className="border-t border-slate-100 hover:bg-slate-50/70">
                <td className="px-3 py-2">
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700">
                    {b.codigo}
                  </span>
                </td>
                <td className="px-3 py-2 text-slate-700">{b.descricao ?? '—'}</td>
                <td className="px-3 py-2 font-medium text-slate-700">{periodo(b.ent1, b.sai1)}</td>
                <td className="px-3 py-2 text-slate-600">{periodo(b.ent2, b.sai2)}</td>
                <td className="px-3 py-2 text-slate-600">{horasTexto(b.horasDia)}</td>
                <td className="px-3 py-2 text-center text-slate-600">{b.qtdPessoas ?? '—'}</td>
                <td className="px-3 py-2 text-xs text-slate-500">{b.ondeAplica ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

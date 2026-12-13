import { useEffect, useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import type { LojaLista } from '../../../../preload/tipos'
import { formatarNumero } from '../../lib/formato'
import ModalEditarLoja from '../lojas/ModalEditarLoja'
import CampoBusca from '../ui/CampoBusca'
import Seletor from '../ui/Seletor'
import TabelaLojas from './TabelaLojas'

export default function PaginaLojas({
  onAbrirEscala
}: {
  /** Abre a escala visual da loja escolhida. */
  onAbrirEscala?: (lojaId: number) => void
}): React.JSX.Element {
  const [regionais, setRegionais] = useState<string[]>([])
  const [regional, setRegional] = useState('')
  const [busca, setBusca] = useState('')
  const [lojas, setLojas] = useState<LojaLista[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)
  const [editando, setEditando] = useState<LojaLista | null>(null)
  const [recarregar, setRecarregar] = useState(0)

  useEffect(() => {
    window.api
      .regionais()
      .then(setRegionais)
      .catch(() => setRegionais([]))
  }, [])

  useEffect(() => {
    let ativo = true
    // Pequena espera para não consultar o banco a cada tecla digitada.
    const temporizador = setTimeout(() => {
      window.api
        .lojas({ regional: regional || undefined, busca: busca || undefined })
        .then((lista) => {
          if (!ativo) return
          setLojas(lista)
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
  }, [regional, busca, recarregar])

  const trocarRegional = (valor: string): void => {
    setCarregando(true)
    setRegional(valor)
  }

  const buscar = (valor: string): void => {
    setCarregando(true)
    setBusca(valor)
  }

  const totalPessoas = lojas.reduce((soma, loja) => soma + loja.colaboradores, 0)

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-[240px_1fr]">
          <Seletor
            rotulo="Regional"
            valor={regional}
            onChange={trocarRegional}
            opcoes={[
              { valor: '', rotulo: `Todas as regionais (${regionais.length})` },
              ...regionais.map((r) => ({ valor: r, rotulo: r }))
            ]}
          />
          <label className="block">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Buscar loja
            </span>
            <CampoBusca
              valor={busca}
              onChange={buscar}
              placeholder="Digite o nome da loja ou da regional…"
            />
          </label>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          {carregando
            ? 'Carregando lojas…'
            : `${formatarNumero(lojas.length)} loja(s) · ${formatarNumero(totalPessoas)} colaborador(es) cadastrado(s)`}
        </p>
      </section>

      {erro ? (
        <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4">
          <AlertTriangle className="mt-0.5 shrink-0 text-rose-600" size={18} />
          <p className="text-sm text-rose-700">{erro}</p>
        </div>
      ) : null}

      <TabelaLojas
        lojas={lojas}
        carregando={carregando}
        onEditar={setEditando}
        onAbrirEscala={onAbrirEscala ? (loja) => onAbrirEscala(loja.id) : undefined}
      />

      <p className="text-xs text-slate-500">
        Clique no nome da loja (ou em “Escala”) para abrir a escala visual daquela loja.
      </p>

      {editando ? (
        <ModalEditarLoja
          loja={editando}
          onFechar={() => setEditando(null)}
          onSalvo={() => {
            setEditando(null)
            setCarregando(true)
            setRecarregar((valor) => valor + 1)
          }}
        />
      ) : null}
    </div>
  )
}

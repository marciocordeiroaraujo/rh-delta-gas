import { useState } from 'react'
import { Palmtree, UserPlus, Users } from 'lucide-react'
import type { ColaboradorLista } from '../../../../preload/tipos'
import { limparCacheContagens } from '../../utils/contagemEmergencias'
import ModalEditarColaborador from '../colaboradores/ModalEditarColaborador'
import ModalNovoColaborador from '../colaboradores/ModalNovoColaborador'
import ModalRemoverColaborador from '../colaboradores/ModalRemoverColaborador'
import Aviso from '../ui/Aviso'
import ListaFeriasAusencias from './ListaFeriasAusencias'
import TabelaEquipe from './TabelaEquipe'

type Vista = 'equipe' | 'ausencias'

interface Props {
  /** Filtro inicial de situação (ex.: "Ativo" ao abrir pelo cartão da Visão Geral). */
  situacaoInicial?: string
}

export default function PaginaColaboradores({ situacaoInicial }: Props): React.JSX.Element {
  const [vista, setVista] = useState<Vista>('equipe')
  const [editando, setEditando] = useState<ColaboradorLista | null>(null)
  const [criando, setCriando] = useState(false)
  const [removendo, setRemovendo] = useState<ColaboradorLista | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [versao, setVersao] = useState(0)

  const aba = (id: Vista, rotulo: string, Icone: typeof Users): React.JSX.Element => (
    <button
      type="button"
      onClick={() => setVista(id)}
      className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
        vista === id
          ? 'bg-blue-600 text-white shadow-sm'
          : 'bg-white text-slate-600 hover:text-blue-700'
      }`}
    >
      <Icone size={15} />
      {rotulo}
    </button>
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-1.5 shadow-sm">
        {aba('equipe', 'Equipe', Users)}
        {aba('ausencias', 'Férias e ausências', Palmtree)}
        <button
          type="button"
          onClick={() => setCriando(true)}
          className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-blue-700"
        >
          <UserPlus size={14} />
          Novo Colaborador
        </button>
        <span className="pr-2 text-xs text-slate-400">
          Dados importados da folha de {`10/2026`}
        </span>
      </div>

      {aviso ? <Aviso texto={aviso} onFechar={() => setAviso(null)} /> : null}

      {vista === 'equipe' ? (
        <TabelaEquipe
          onEditar={setEditando}
          onRemover={setRemovendo}
          versao={versao}
          situacaoInicial={situacaoInicial}
        />
      ) : (
        <ListaFeriasAusencias />
      )}

      {editando ? (
        <ModalEditarColaborador
          colaborador={editando}
          onFechar={() => setEditando(null)}
          onSalvo={() => {
            limparCacheContagens()
            setEditando(null)
            setVersao((valor) => valor + 1)
          }}
          onRemover={() => {
            const alvo = editando
            setEditando(null)
            setRemovendo(alvo)
          }}
        />
      ) : null}

      {criando ? (
        <ModalNovoColaborador
          onFechar={() => setCriando(false)}
          onCriado={(mensagem) => {
            setCriando(false)
            setAviso(mensagem)
            setVersao((valor) => valor + 1)
          }}
        />
      ) : null}

      {removendo ? (
        <ModalRemoverColaborador
          colaborador={removendo}
          onFechar={() => setRemovendo(null)}
          onRemovido={(mensagem) => {
            setRemovendo(null)
            setAviso(mensagem)
            setVersao((valor) => valor + 1)
          }}
        />
      ) : null}
    </div>
  )
}

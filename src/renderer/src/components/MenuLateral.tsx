import { AlertTriangle, Clock, LayoutDashboard, Store, Users, Wallet } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export type Aba =
  | 'visao'
  | 'alertas'
  | 'criticos'
  | 'escala'
  | 'volantes'
  | 'lojas'
  | 'colaboradores'
  | 'horarios'
  | 'assinaturas'

/** Itens que aparecem no menu lateral. */
type ItemAba = 'visao' | 'alertas' | 'lojas' | 'colaboradores' | 'horarios' | 'assinaturas'

interface ItemMenu {
  id: ItemAba
  rotulo: string
  icone: LucideIcon
  /** Só aparece para administrador. */
  somenteAdmin?: boolean
}

/**
 * Menu enxuto: a Escala Visual abre pela loja, os volantes ficaram dentro de
 * Colaboradores e os alertas + emergências críticas são uma tela só.
 */
const ITENS: ItemMenu[] = [
  { id: 'visao', rotulo: 'Visão Geral', icone: LayoutDashboard },
  { id: 'alertas', rotulo: 'Alertas e emergências', icone: AlertTriangle },
  { id: 'lojas', rotulo: 'Lojas', icone: Store },
  { id: 'colaboradores', rotulo: 'Colaboradores', icone: Users },
  { id: 'horarios', rotulo: 'Horários-Padrão', icone: Clock },
  { id: 'assinaturas', rotulo: 'Contas e assinaturas', icone: Wallet, somenteAdmin: true }
]

interface Props {
  aba: Aba
  onSelecionar: (aba: Aba) => void
  totalLojas?: number | null
  /** Papel do usuário logado — o item de administração só aparece para admin. */
  papel?: 'admin' | 'usuario' | null
}

export default function MenuLateral({
  aba,
  onSelecionar,
  totalLojas,
  papel = null
}: Props): React.JSX.Element {
  const itens = ITENS.filter((item) => !item.somenteAdmin || papel === 'admin')

  return (
    <aside className="flex w-60 shrink-0 flex-col border-r border-slate-200 bg-white">
      <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-4">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-base font-bold text-white">
          Δ
        </div>
        <div className="leading-tight">
          <p className="text-sm font-bold text-slate-800">Delta Gás</p>
          <p className="text-[11px] text-slate-500">Escala 5x2 · 42h</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 p-3">
        {itens.map((item) => {
          const Icone = item.icone
          // Telas que "moraram" em outro item mantêm o menu aceso:
          // escala de uma loja → Lojas; emergências críticas → Alertas; volantes → Colaboradores.
          const ativo =
            aba === item.id ||
            (item.id === 'lojas' && aba === 'escala') ||
            (item.id === 'alertas' && aba === 'criticos') ||
            (item.id === 'colaboradores' && aba === 'volantes')
          const rotulo =
            item.id === 'lojas' && totalLojas ? `${item.rotulo} (${totalLojas})` : item.rotulo
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelecionar(item.id)}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                ativo
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-800'
              }`}
            >
              <Icone size={18} className={ativo ? 'text-blue-600' : 'text-slate-400'} />
              {rotulo}
            </button>
          )
        })}
      </nav>
    </aside>
  )
}

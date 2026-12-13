import { Database, FileSpreadsheet, RefreshCw, HardDrive, CalendarClock } from 'lucide-react'
import type { StatusBanco } from '../../../preload/tipos'
import { formatarDataHora, nomeDoArquivo } from '../lib/formato'

interface Props {
  status: StatusBanco
  carregando: boolean
  onReimportar: () => void
}

export default function PainelBanco({
  status,
  carregando,
  onReimportar
}: Props): React.JSX.Element {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <header className="mb-4 flex items-center gap-2">
        <Database size={18} className="text-blue-600" />
        <h2 className="text-base font-semibold text-slate-800">Banco de dados local</h2>
        <span
          className={`ml-auto rounded-full px-2.5 py-1 text-xs font-semibold ${
            status.importado ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
          }`}
        >
          {status.importado ? 'Dados importados' : 'Sem dados'}
        </span>
      </header>

      <dl className="space-y-3 text-sm">
        <div className="flex items-start gap-2">
          <HardDrive size={16} className="mt-0.5 shrink-0 text-slate-400" />
          <div className="min-w-0">
            <dt className="font-medium text-slate-600">Arquivo</dt>
            <dd className="break-all text-slate-500">{status.caminho}</dd>
          </div>
        </div>

        <div className="flex items-start gap-2">
          <FileSpreadsheet size={16} className="mt-0.5 shrink-0 text-slate-400" />
          <div className="min-w-0">
            <dt className="font-medium text-slate-600">Planilha de origem</dt>
            <dd className="break-all text-slate-500" title={status.arquivoOrigem}>
              {status.arquivoOrigem === '—' ? '—' : nomeDoArquivo(status.arquivoOrigem)}
            </dd>
          </div>
        </div>

        <div className="flex items-start gap-2">
          <CalendarClock size={16} className="mt-0.5 shrink-0 text-slate-400" />
          <div>
            <dt className="font-medium text-slate-600">Última importação</dt>
            <dd className="text-slate-500">{formatarDataHora(status.importadoEm)}</dd>
          </div>
        </div>
      </dl>

      <button
        type="button"
        onClick={onReimportar}
        disabled={carregando}
        className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5
                   text-sm font-semibold text-white transition hover:bg-blue-700
                   disabled:cursor-not-allowed disabled:opacity-60"
      >
        <RefreshCw size={16} className={carregando ? 'animate-spin' : ''} />
        {carregando ? 'Importando planilha…' : 'Reimportar planilha'}
      </button>

      <p className="mt-3 text-xs leading-relaxed text-slate-500">
        A reimportação apaga os dados importados e lê novamente o arquivo
        <span className="font-semibold text-slate-600"> dados_rh.xlsx</span>. A escala montada pelo
        RH não é afetada nesta fase.
      </p>
    </section>
  )
}

import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import type { EscalaSemana, LojaLista, ParametrosRh } from '../../../../preload/tipos'
import {
  datasDaSemana,
  hojeIso,
  intervaloDaSemana,
  segundaDaSemanaNaVolta,
  segundaFeira,
  semanaDaData
} from '../../utils/ciclo'
import { limparCacheContagens } from '../../utils/contagemEmergencias'
import { auditarEscala } from '../../utils/validadorCLT'
import type { AvisoWhatsapp } from '../../utils/avisos'
import CartaoLoja from '../escala/CartaoLoja'
import FiltrosEscala from '../escala/FiltrosEscala'
import GradeEscala from '../escala/GradeEscala'
import Legenda from '../escala/Legenda'
import ModalGerarEscala from '../escala/ModalGerarEscala'
import PainelEmergencias from '../escala/PainelEmergencias'
import TabelaFuncoes from '../escala/TabelaFuncoes'
import BarraMontagem from '../escala/BarraMontagem'
import EstadoEscala from '../escala/EstadoEscala'
import Aviso from '../ui/Aviso'
import ModaisEscala, { type SelecaoEscala } from './ModaisEscala'
import ModaisLoja from './ModaisLoja'
import { useAcoesEscala } from './useAcoesEscala'
import { useContagensEmergencia } from './useContagensEmergencia'

interface Props {
  /** Loja escolhida na lista de Lojas (ou na Visão Geral/Alertas). */
  lojaInicial?: number | null
  /** Semana do ciclo a abrir; `null` = semana de hoje. */
  semanaInicial?: number | null
  /** Volta para a tela de onde a escala foi aberta. */
  onVoltar?: () => void
  /** Texto do botão de voltar (ex.: "Voltar para Lojas"). */
  rotuloVoltar?: string
}

export default function PaginaEscala({
  lojaInicial = null,
  semanaInicial = null,
  onVoltar,
  rotuloVoltar = 'Voltar'
}: Props): React.JSX.Element {
  const [regionais, setRegionais] = useState<string[]>([])
  const [lojas, setLojas] = useState<LojaLista[]>([])
  const [regional, setRegional] = useState('')
  const [lojaId, setLojaId] = useState<number | null>(lojaInicial)
  /** Fase 12: data que está sendo vista e início do ciclo (segunda da Semana 1). */
  const [dataReferencia, setDataReferencia] = useState(hojeIso())
  const [inicioCiclo, setInicioCiclo] = useState<string | null>(null)
  /** Semana do ciclo (1 a 6) da data escolhida. */
  const semana = inicioCiclo ? semanaDaData(inicioCiclo, dataReferencia) : (semanaInicial ?? 1)
  const [escala, setEscala] = useState<EscalaSemana | null>(null)
  const [parametros, setParametros] = useState<ParametrosRh | null>(null)
  const [carregandoLojas, setCarregandoLojas] = useState(true)
  const [carregandoEscala, setCarregandoEscala] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [selecao, setSelecao] = useState<SelecaoEscala | null>(null)
  const [avisos, setAvisos] = useState<AvisoWhatsapp[] | null>(null)
  const [editarLoja, setEditarLoja] = useState(false)
  const [novoColaborador, setNovoColaborador] = useState(false)
  const [gerarAutomatica, setGerarAutomatica] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  const [recarregar, setRecarregar] = useState(0)

  useEffect(() => {
    window.api
      .regionais()
      .then(setRegionais)
      .catch((e) => setErro(e instanceof Error ? e.message : String(e)))
    window.api
      .parametros()
      .then(setParametros)
      .catch(() => setParametros(null))
  }, [])

  // Fase 12: descobre (ou define) o início do ciclo e posiciona na semana pedida.
  // Roda só na montagem — depois quem manda na semana é a data escolhida.
  const posicionado = useRef(false)
  useEffect(() => {
    if (posicionado.current) return
    posicionado.current = true
    let ativo = true
    window.api
      .inicioCiclo()
      .then((inicio) => {
        if (!ativo) return
        const base = inicio ?? segundaFeira(hojeIso())
        setInicioCiclo(base)
        if (!inicio) void window.api.definirInicioCiclo(base)
        const hoje = hojeIso()
        const semanaPedida = semanaInicial ?? semanaDaData(base, hoje)
        const inicioDaPedida = segundaDaSemanaNaVolta(base, semanaPedida, hoje)
        // Se a semana pedida é a de hoje, o campo mostra a data de hoje.
        setDataReferencia(inicioDaPedida === segundaFeira(hoje) ? hoje : inicioDaPedida)
        setCarregandoEscala(true)
      })
      .catch(() => undefined)
    return () => {
      ativo = false
    }
  }, [semanaInicial])

  // Ao trocar a regional, recarrega a lista de lojas e mantém uma seleção válida.
  useEffect(() => {
    let ativo = true
    window.api
      .lojas(regional ? { regional } : {})
      .then((lista) => {
        if (!ativo) return
        setLojas(lista)
        const proxima =
          lojaId !== null && lista.some((l) => l.id === lojaId) ? lojaId : (lista[0]?.id ?? null)
        setLojaId(proxima)
        if (proxima !== null) setCarregandoEscala(true)
        setCarregandoLojas(false)
        setErro(null)
      })
      .catch((e) => {
        if (!ativo) return
        setErro(e instanceof Error ? e.message : String(e))
        setCarregandoLojas(false)
      })
    return () => {
      ativo = false
    }
  }, [regional])

  // Carrega a grade da loja/semana escolhida.
  useEffect(() => {
    if (lojaId === null) return
    let ativo = true
    window.api
      .escala(lojaId, semana)
      .then((dados) => {
        if (!ativo) return
        setEscala(dados)
        setErro(null)
      })
      .catch((e) => {
        if (ativo) setErro(e instanceof Error ? e.message : String(e))
      })
      .finally(() => {
        if (ativo) setCarregandoEscala(false)
      })
    return () => {
      ativo = false
    }
  }, [lojaId, semana, recarregar])

  const escolherLoja = (id: number): void => {
    setCarregandoEscala(true)
    setLojaId(id)
  }

  const escolherSemana = (valor: number): void => {
    setCarregandoEscala(true)
    if (inicioCiclo) setDataReferencia(segundaDaSemanaNaVolta(inicioCiclo, valor, dataReferencia))
  }

  /** Escolhe um dia (ou qualquer data do mês) e mostra a semana em que ela cai. */
  const escolherData = (valor: string): void => {
    setCarregandoEscala(true)
    setDataReferencia(valor)
  }

  /** Guarda o início do ciclo (segunda-feira da Semana 1). */
  const definirInicio = (valor: string | null): void => {
    const base = valor ?? segundaFeira(hojeIso())
    setInicioCiclo(base)
    setCarregandoEscala(true)
    window.api
      .definirInicioCiclo(base)
      .catch((e) => setErro(e instanceof Error ? e.message : String(e)))
  }

  const escolherRegional = (valor: string): void => {
    setCarregandoLojas(true)
    setRegional(valor)
  }

  const carregando = carregandoLojas || carregandoEscala
  const contagens = useContagensEmergencia(lojas, semana, recarregar)
  const escalaVisivel = escala && escala.loja.id === lojaId ? escala : null
  /** Segunda-feira da semana mostrada (a semana que contém a data escolhida). */
  const segundaSemana = inicioCiclo ? segundaFeira(dataReferencia) : null
  const datasSemana = segundaSemana ? datasDaSemana(segundaSemana) : undefined
  const auditoria = useMemo(
    () => (escalaVisivel && parametros ? auditarEscala(escalaVisivel, parametros) : null),
    [escalaVisivel, parametros]
  )

  const aoSalvar = (novosAvisos: AvisoWhatsapp[]): void => {
    setSelecao(null)
    setAvisos(novosAvisos)
    limparCacheContagens()
    setCarregandoEscala(true)
    setRecarregar((valor) => valor + 1)
  }

  const { recarregarEscala, exportarPdf, exportando } = useAcoesEscala({
    lojaId,
    semana,
    setEscala,
    setErro,
    setAviso
  })

  return (
    <div className="space-y-4">
      {onVoltar ? (
        <button
          type="button"
          onClick={onVoltar}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
        >
          <ArrowLeft size={13} />
          {rotuloVoltar}
        </button>
      ) : null}

      <FiltrosEscala
        regionais={regionais}
        regional={regional}
        onRegional={escolherRegional}
        lojas={lojas}
        lojaId={lojaId}
        onLoja={escolherLoja}
        semana={semana}
        onSemana={escolherSemana}
        dataReferencia={dataReferencia}
        onDataReferencia={escolherData}
        inicioCiclo={inicioCiclo}
        onInicioCiclo={definirInicio}
        contagens={contagens}
        onNovoColaborador={() => setNovoColaborador(true)}
        onGerarAutomatica={() => setGerarAutomatica(true)}
      />

      {aviso ? <Aviso texto={aviso} onFechar={() => setAviso(null)} /> : null}

      <EstadoEscala
        erro={erro}
        carregando={carregando}
        semLojas={!carregandoLojas && lojas.length === 0 && !erro}
      />

      {!carregando && escalaVisivel ? (
        <>
          {/* 1) As funções e quem está na loja */}
          <TabelaFuncoes escala={escalaVisivel} />

          {/* 2) Como a loja funciona + ações (editar, PDF) */}
          <CartaoLoja
            loja={escalaVisivel.loja}
            semana={escalaVisivel.semana}
            intervalo={segundaSemana ? intervaloDaSemana(segundaSemana) : null}
            onEditar={() => setEditarLoja(true)}
            onExportar={(modo) => void exportarPdf(modo, escalaVisivel.loja.id)}
            exportando={exportando}
          />

          {/* 3) A escala da semana */}
          {parametros ? (
            <BarraMontagem
              escala={escalaVisivel}
              parametros={parametros}
              onAtualizar={recarregarEscala}
              onSalvo={() => {
                limparCacheContagens()
                setCarregandoEscala(true)
                setRecarregar((valor) => valor + 1)
              }}
            />
          ) : null}

          <GradeEscala
            escala={escalaVisivel}
            celulas={auditoria?.celulas}
            dias={auditoria?.dias}
            datas={datasSemana}
            onCelula={(colaboradorId, dia) => setSelecao({ colaboradorId, dia })}
          />
          <Legenda />

          {/* 4) Por último, os sinais de emergência */}
          {auditoria && parametros ? (
            <PainelEmergencias
              escala={escalaVisivel}
              parametros={parametros}
              auditoria={auditoria}
              onVolanteAlocado={() => {
                limparCacheContagens()
                setCarregandoEscala(true)
                setRecarregar((valor) => valor + 1)
              }}
            />
          ) : null}
        </>
      ) : null}

      <ModaisEscala
        escala={escalaVisivel}
        parametros={parametros}
        auditoria={auditoria}
        selecao={selecao}
        avisos={avisos}
        onFecharSelecao={() => setSelecao(null)}
        onFecharAvisos={() => setAvisos(null)}
        onSalvo={aoSalvar}
      />

      {/* Fase 13: geração automática da escala da loja */}
      {gerarAutomatica && escalaVisivel && parametros ? (
        <ModalGerarEscala
          escala={escalaVisivel}
          parametros={parametros}
          semana={semana}
          onFechar={() => setGerarAutomatica(false)}
          onAplicado={(mensagem) => {
            setGerarAutomatica(false)
            setAviso(mensagem)
            limparCacheContagens()
            setCarregandoEscala(true)
            setRecarregar((valor) => valor + 1)
          }}
        />
      ) : null}

      <ModaisLoja
        escala={escalaVisivel}
        lojaId={lojaId}
        editandoLoja={editarLoja}
        criando={novoColaborador}
        onFecharLoja={() => setEditarLoja(false)}
        onSalvoLoja={() => {
          setEditarLoja(false)
          limparCacheContagens()
          setCarregandoEscala(true)
          setRecarregar((valor) => valor + 1)
        }}
        onFecharCriacao={() => setNovoColaborador(false)}
        onCriado={(mensagem) => {
          setNovoColaborador(false)
          setAviso(mensagem)
          setCarregandoEscala(true)
          setRecarregar((valor) => valor + 1)
        }}
      />
    </div>
  )
}

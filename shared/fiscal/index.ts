import { gerarAlertas, type Alerta, type ContextoAlertas } from './alertas'
import { calcularDeclaracao, type ResultadoCalculo } from './calculo'
import type { DeclaracaoEntrada } from './entrada'
import { obterRegras } from './regras'
import { gerarRoteiro, type FichaRoteiro } from './roteiro'

export interface Analise {
  calculo: ResultadoCalculo
  alertas: Alerta[]
  roteiro: FichaRoteiro[]
}

/** Ponto de entrada do motor fiscal: uma declaração entra, cálculo + alertas + roteiro saem. */
export function analisarDeclaracao(entrada: DeclaracaoEntrada, contexto: ContextoAlertas): Analise {
  const regras = obterRegras(entrada.anoCalendario)
  const calculo = calcularDeclaracao(entrada, regras)
  return {
    calculo,
    alertas: gerarAlertas(entrada, calculo, regras, contexto),
    roteiro: gerarRoteiro(entrada, calculo),
  }
}

export type { Alerta, ContextoAlertas } from './alertas'
export type { ResultadoCalculo, ResultadoModelo, Deducoes } from './calculo'
export type { DeclaracaoEntrada, DependenteEntrada, PessoaEntrada, BemEntrada, Parentesco } from './entrada'
export type { FichaRoteiro, ItemRoteiro, CampoRoteiro } from './roteiro'
export type { Lancamento, TipoLancamento, LancamentoDo } from './lancamentos'
export { lancamento as esquemaLancamento } from './lancamentos'
export { anosSuportados } from './regras'
export { descreverSaldo, formatarReais, reais } from './dinheiro'
export { formatarDocumento, cpfValido } from './documentos'

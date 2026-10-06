/** Todo valor monetário do app é um inteiro em centavos. Nunca use float para dinheiro. */
export type Centavos = number

/** Converte reais (ex.: 1234.56) para centavos (123456). Use só em testes e na borda da UI. */
export function reais(valor: number): Centavos {
  return Math.round(valor * 100)
}

/** Casas decimais aceitas nas taxas. 0.095575 (Lei 15.270/2025) usa 6. */
const ESCALA_TAXA = 1_000_000

/**
 * Aplica uma taxa (ex.: 0.275) e arredonda para o centavo, com empates para longe do zero.
 * A conta é feita em inteiros: em ponto flutuante, 8700000 x 0.095575 dá 831502.4999...
 * e o arredondamento erraria um centavo.
 */
export function percentual(valor: Centavos, taxa: number): Centavos {
  const produto = valor * Math.round(taxa * ESCALA_TAXA)
  return Math.sign(produto) * Math.round(Math.abs(produto) / ESCALA_TAXA) + 0
}

export function somar(valores: Centavos[]): Centavos {
  return valores.reduce((total, v) => total + v, 0)
}

const formatador = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

/** 123456 -> "R$ 1.234,56" (o espaço é não separável, U+00A0). */
export function formatarReais(valor: Centavos): string {
  return formatador.format(valor / 100)
}

/** Saldo da declaração em palavras: positivo é imposto a pagar, negativo é restituição. */
export function descreverSaldo(saldo: Centavos): string {
  if (saldo === 0) return 'Nada a pagar nem a restituir'
  return `${saldo > 0 ? 'A pagar' : 'A restituir'} ${formatarReais(Math.abs(saldo))}`
}

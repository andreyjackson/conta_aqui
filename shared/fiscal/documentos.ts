/**
 * Tira a máscara (pontos, traços, barras e espaços) e põe letras em maiúsculas.
 * Qualquer outro caractere continua lá, para a validação recusar.
 */
export function normalizarDocumento(valor: string): string {
  return valor.replace(/[.\-/\s]/g, '').toUpperCase()
}

/** Módulo 11 da Receita. Cada caractere vale seu código ASCII menos 48: dígitos valem 0 a 9, letras de A=17 a Z=42. */
function digitoVerificador(base: string, pesos: number[]): number {
  const soma = [...base].reduce((total, c, i) => total + (c.charCodeAt(0) - 48) * pesos[i]!, 0)
  const resto = soma % 11
  return resto < 2 ? 0 : 11 - resto
}

export function cpfValido(valor: string): boolean {
  const cpf = normalizarDocumento(valor)
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false
  const d1 = digitoVerificador(cpf.slice(0, 9), [10, 9, 8, 7, 6, 5, 4, 3, 2])
  const d2 = digitoVerificador(cpf.slice(0, 10), [11, 10, 9, 8, 7, 6, 5, 4, 3, 2])
  return cpf.endsWith(`${d1}${d2}`)
}

/** Aceita o CNPJ numérico e o alfanumérico (emitido desde julho de 2026): 12 letras ou dígitos e 2 dígitos verificadores. */
export function cnpjValido(valor: string): boolean {
  const cnpj = normalizarDocumento(valor)
  if (!/^[0-9A-Z]{12}\d{2}$/.test(cnpj) || /^(.)\1{13}$/.test(cnpj)) return false
  const d1 = digitoVerificador(cnpj.slice(0, 12), [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2])
  const d2 = digitoVerificador(cnpj.slice(0, 13), [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2])
  return cnpj.endsWith(`${d1}${d2}`)
}

export function documentoValido(valor: string): boolean {
  const documento = normalizarDocumento(valor)
  if (documento.length === 11) return cpfValido(documento)
  if (documento.length === 14) return cnpjValido(documento)
  return false
}

/** "52998224725" -> "529.982.247-25"; "12abc34501de35" -> "12.ABC.345/01DE-35". Outros valores voltam como vieram. */
export function formatarDocumento(valor: string): string {
  const d = normalizarDocumento(valor)
  if (/^\d{11}$/.test(d)) return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')
  if (/^[0-9A-Z]{12}\d{2}$/.test(d)) return d.replace(/(.{2})(.{3})(.{3})(.{4})(.{2})/, '$1.$2.$3/$4-$5')
  return valor
}

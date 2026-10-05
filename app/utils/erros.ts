/** Extrai a mensagem de erro enviada pela API (campo `message` do corpo da resposta). */
export function mensagemDeErro(erro: unknown): string {
  const corpo = (erro as { data?: { message?: string } })?.data
  return corpo?.message ?? (erro instanceof Error ? erro.message : 'Erro inesperado.')
}

type Metodo = 'POST' | 'PUT' | 'PATCH' | 'DELETE'

/**
 * Escrita na API. Contorna a inferência de tipos de rota do Nuxt, que estoura
 * ("Excessive stack depth") quando a URL é montada em tempo de execução.
 */
export function enviar<T = unknown>(url: string, method: Metodo, body?: unknown): Promise<T> {
  return ($fetch as (url: string, opcoes: object) => Promise<T>)(url, { method, body })
}

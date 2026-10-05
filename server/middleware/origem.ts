// O app só atende este computador. Recusa pedidos com outro endereço no Host (proteção contra
// DNS rebinding) e escritas vindas de outros sites (proteção contra CSRF).
const hostLocal = /^(127\.0\.0\.1|localhost)(:\d+)?$/

export default defineEventHandler((event) => {
  if (!hostLocal.test(getRequestHeader(event, 'host') ?? '')) {
    throw createError({ statusCode: 403, statusMessage: 'Forbidden', message: 'Endereço não permitido.' })
  }
  const site = getRequestHeader(event, 'sec-fetch-site')
  const escrita = event.method !== 'GET' && event.method !== 'HEAD'
  if (escrita && site && site !== 'same-origin' && site !== 'none') {
    throw createError({ statusCode: 403, statusMessage: 'Forbidden', message: 'Pedido de outro site bloqueado.' })
  }
})

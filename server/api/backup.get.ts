import { exportarBackup } from '../repositorio/backup'

export default rota((event) => {
  // Data local, e não UTC: um backup feito à noite no Brasil não ganha a data de amanhã.
  const data = new Date().toLocaleDateString('sv-SE')
  setResponseHeaders(event, {
    'content-type': 'application/vnd.sqlite3',
    'content-disposition': `attachment; filename="conta-aqui-${data}.sqlite"`,
    'cache-control': 'no-store',
  })
  return exportarBackup(useBanco())
})

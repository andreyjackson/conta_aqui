import { exportarBackup } from '../repositorio/backup'

export default rota((event) => {
  const data = new Date().toISOString().slice(0, 10)
  setResponseHeaders(event, {
    'content-type': 'application/vnd.sqlite3',
    'content-disposition': `attachment; filename="conta-aqui-${data}.sqlite"`,
  })
  return exportarBackup(useBanco())
})

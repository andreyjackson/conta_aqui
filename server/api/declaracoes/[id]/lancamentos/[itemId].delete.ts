import { removerLancamento } from '../../../../repositorio/declaracoes'

export default rota((event) => {
  removerLancamento(useBanco(), parametroId(event), parametroId(event, 'itemId'))
  return { ok: true }
})

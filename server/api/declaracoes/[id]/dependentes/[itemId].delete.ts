import { removerDependente } from '../../../../repositorio/declaracoes'

export default rota((event) => {
  removerDependente(useBanco(), parametroId(event), parametroId(event, 'itemId'))
  return { ok: true }
})

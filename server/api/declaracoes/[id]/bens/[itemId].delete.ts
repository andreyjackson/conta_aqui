import { removerBem } from '../../../../repositorio/declaracoes'

export default rota((event) => {
  removerBem(useBanco(), parametroId(event), parametroId(event, 'itemId'))
  return { ok: true }
})

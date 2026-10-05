import { atualizarBem, esquemaBem } from '../../../../repositorio/declaracoes'

export default rota(async (event) =>
  atualizarBem(useBanco(), parametroId(event), parametroId(event, 'itemId'), await lerCorpo(event, esquemaBem)),
)

import { adicionarDependente, esquemaNovoDependente } from '../../../repositorio/declaracoes'

export default rota(async (event) =>
  adicionarDependente(useBanco(), parametroId(event), await lerCorpo(event, esquemaNovoDependente)),
)

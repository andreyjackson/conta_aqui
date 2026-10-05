import { criarDeclaracao, esquemaNovaDeclaracao } from '../../repositorio/declaracoes'

export default rota(async (event) => criarDeclaracao(useBanco(), await lerCorpo(event, esquemaNovaDeclaracao)))

import { adicionarBem, esquemaBem } from '../../../repositorio/declaracoes'

export default rota(async (event) => adicionarBem(useBanco(), parametroId(event), await lerCorpo(event, esquemaBem)))

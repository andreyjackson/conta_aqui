import { obterDeclaracao } from '../../../repositorio/declaracoes'

export default rota((event) => obterDeclaracao(useBanco(), parametroId(event)))

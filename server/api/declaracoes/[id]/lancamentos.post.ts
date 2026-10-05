import { adicionarLancamento } from '../../../repositorio/declaracoes'

// A validação do corpo acontece dentro de adicionarLancamento, com o esquema do motor fiscal.
export default rota(async (event) => adicionarLancamento(useBanco(), parametroId(event), await readBody(event)))

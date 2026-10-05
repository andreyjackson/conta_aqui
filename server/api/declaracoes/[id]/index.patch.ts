import { atualizarStatus, esquemaStatus } from '../../../repositorio/declaracoes'

export default rota(async (event) => atualizarStatus(useBanco(), parametroId(event), await lerCorpo(event, esquemaStatus)))

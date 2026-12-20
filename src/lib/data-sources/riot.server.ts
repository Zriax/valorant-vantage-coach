// Integração oficial com a Riot — DESLIGADA.
//
// Para ligar são necessários, nesta ordem:
//   1. Produto registrado e aprovado no portal de desenvolvedores da Riot (chave de produção).
//   2. Cliente de Riot Sign On (RSO) emitido pela Riot para este produto.
//   3. Segredos RIOT_API_KEY, RIOT_RSO_CLIENT_ID e RIOT_RSO_CLIENT_SECRET no projeto.
//   4. Rota pública de retorno do login (/api/public/riot/callback) que troca o código pelo token,
//      lê /riot/account/v1/accounts/me e grava riot_verified = true com o cliente de serviço.
//   5. Sincronização por VAL-MATCH-V1 somente para jogadores que autorizaram pelo RSO.
//
// Enquanto isso não existir, nenhuma chamada à Riot é feita.
export const RIOT_INTEGRATION_ENABLED = false;

export function riotConfigured(): boolean {
  return (
    RIOT_INTEGRATION_ENABLED &&
    Boolean(process.env["RIOT_API_KEY"] && process.env["RIOT_RSO_CLIENT_ID"] && process.env["RIOT_RSO_CLIENT_SECRET"])
  );
}

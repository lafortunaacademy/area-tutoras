import Link from 'next/link';
import { getSessao } from '@/lib/session';

/**
 * Quando a área de uma cliente não abre.
 *
 * Antes caía no 404 padrão do Next — "This page could not be found", em inglês,
 * sem barra lateral e sem pista nenhuma. E o motivo mais comum nem é endereço
 * errado: é a cliente que ainda está no modelo antigo do controle, porque a
 * área nova só existe depois que a página dela é migrada. O
 * `exigirMentoradaDoModeloNovo` responde 404 nesse caso de propósito.
 *
 * O texto não diz qual dos dois é. Dizer "essa existe, mas não foi migrada"
 * para quem digitou um endereço qualquer seria confirmar que a cliente existe,
 * e isso não é da conta de quem está do outro lado. Os dois caminhos de saída
 * resolvem tanto para quem administra quanto para a cliente.
 */
export default async function AreaNaoEncontrada() {
  // A cliente não entra em Acessos: para ela aquele botão seria uma porta
  // fechada. `getSessao` é só do time, então ela devolve nulo no lado dela.
  const sessao = await getSessao().catch(() => null);

  return (
    <div className="flex min-h-[60dvh] items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-borda bg-superficie p-7 text-center">
        <h1 className="display text-2xl text-marca">Esta área ainda não abre</h1>

        <p className="mt-2 text-sm text-texto-suave">
          Ou a cliente ainda não foi migrada para o modelo novo do controle, e aí a área dela só
          existe depois da migração, ou o endereço não é de ninguém.
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/mentoradas"
            className="rounded-xl bg-marca px-5 py-2.5 text-sm font-medium text-marca-contraste transition hover:opacity-90"
          >
            Voltar para as mentoradas
          </Link>
          {sessao?.real.is_admin ? (
            <Link
              href="/admin"
              className="rounded-xl border border-borda px-5 py-2.5 text-sm text-texto-suave transition hover:border-marca hover:text-marca"
            >
              Ver quem tem acesso
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}

'use client';

import { startTransition, useActionState, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Camera, Check, Loader2, Pencil, X } from 'lucide-react';
import { iniciais } from '@/lib/iniciais';
import { FOTO_MAXIMA_BYTES, NOME_MAXIMO } from '@/lib/perfil';
import { PERFIL_PARADO, salvarFotoDaCliente, salvarNomeDaCliente } from '@/app/mentoradas/actions';
import { RecortarFoto } from './RecortarFoto';

/**
 * As duas únicas coisas da área que a cliente escreve sobre si mesma: a foto e
 * o nome. Ficam onde já estavam na tela, com um botão em cima de cada uma.
 *
 * Nada de página de perfil à parte: o retrato dela já abre o Início e o nome já
 * está na saudação. Um lugar separado para editar o que está bem ali seria um
 * caminho a mais para a mesma coisa.
 *
 * O `router.refresh()` e o fechar do campo acontecem dentro da própria ação, e
 * não num efeito: efeito que chama `setState` dispara renderização em cascata,
 * e o lint do projeto barra com razão.
 */

const MEGA = 1024 * 1024;

/**
 * O retrato redondo do topo, com a câmera no canto.
 *
 * Escolher o arquivo abre o recorte; confirmar o recorte já envia. Não há
 * "salvar" depois porque não sobra nada para decidir.
 */
export function FotoDaCliente({
  mentoradaId,
  nome,
  foto,
  editavel = false,
  demonstracao = false,
}: {
  mentoradaId: string;
  nome: string;
  foto: string | null;
  editavel?: boolean;
  /** Na prévia a foto é cortada e aparece, mas não sobe para lugar nenhum. */
  demonstracao?: boolean;
}) {
  const router = useRouter();
  const [escolhida, setEscolhida] = useState<File | null>(null);
  const [recem, setRecem] = useState<string | null>(null);
  const [falhou, setFalhou] = useState(false);
  const [recusada, setRecusada] = useState<string | null>(null);
  /** O recado do servidor já foi lido e fechado: não reabre sozinho. */
  const [dispensado, setDispensado] = useState(false);
  const campo = useRef<HTMLInputElement>(null);

  const [estado, enviar, enviando] = useActionState(
    async (anterior: typeof PERFIL_PARADO, form: FormData) => {
      if (demonstracao) return { ok: true as const };
      const resposta = await salvarFotoDaCliente(anterior, form);
      if (resposta.ok) {
        setEscolhida(null);
        router.refresh();
      }
      return resposta;
    },
    PERFIL_PARADO,
  );

  const mostrada = recem ?? foto;
  const retrato =
    mostrada && !falhou ? (
      // eslint-disable-next-line @next/next/no-img-element -- já sai reduzida da rota
      <img src={mostrada} alt="" onError={() => setFalhou(true)} className="size-full object-cover" />
    ) : (
      <span className="display flex size-full items-center justify-center text-2xl text-marca">
        {iniciais(nome)}
      </span>
    );

  const moldura =
    'absolute -bottom-12 left-6 size-24 rounded-full border-4 border-fundo bg-marca-suave shadow-[var(--sombra)]';

  if (!editavel) return <div className={`${moldura} overflow-hidden`}>{retrato}</div>;

  const aviso = recusada ?? (dispensado ? null : (estado.erro ?? null));

  /**
   * Fecha o recorte e esvazia o campo de arquivo.
   *
   * O campo só é limpo aqui, e não na hora da escolha: zerar `value` no mesmo
   * instante em que se lê o arquivo solta a referência, e o recorte abria
   * dizendo que não conseguiu ler a imagem. Limpo no fim, o mesmo arquivo pode
   * ser escolhido de novo depois de um cancelar — sem isso, o segundo clique
   * no mesmo retrato não dispara nada.
   */
  const fechar = () => {
    setEscolhida(null);
    if (campo.current) campo.current.value = '';
  };

  return (
    <>
      <div className={moldura}>
        <label
          title={aviso || 'Trocar a sua foto'}
          className="group relative block size-full cursor-pointer"
        >
          <span className="block size-full overflow-hidden rounded-full">{retrato}</span>

          <span className="absolute right-0 bottom-0 flex size-8 items-center justify-center rounded-full border-2 border-fundo bg-marca text-marca-contraste transition group-hover:opacity-90">
            {enviando ? (
              <Loader2 aria-hidden size={14} className="animate-spin" />
            ) : (
              <Camera aria-hidden size={14} />
            )}
          </span>

          <input
            ref={campo}
            type="file"
            accept="image/*"
            disabled={enviando}
            onChange={(e) => {
              const arquivo = e.currentTarget.files?.[0] ?? null;
              setFalhou(false);
              setDispensado(true);
              if (arquivo && arquivo.size > FOTO_MAXIMA_BYTES) {
                setRecusada(`Essa imagem tem mais de ${Math.round(FOTO_MAXIMA_BYTES / MEGA)} MB. Tente uma menor.`);
                return;
              }
              setRecusada(null);
              setEscolhida(arquivo);
            }}
            className="sr-only"
          />
          <span className="sr-only">Trocar a sua foto</span>
        </label>
      </div>

      {/* O recado vai numa janelinha, e não solto embaixo do retrato: ali ele
          cairia por cima da saudação, que começa logo abaixo da capa. */}
      {aviso && !escolhida ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="flex max-w-sm flex-col gap-4 rounded-2xl border border-borda bg-superficie p-5">
            <p className="text-sm text-parado">{aviso}</p>
            <button
              type="button"
              onClick={() => {
                setRecusada(null);
                setDispensado(true);
              }}
              className="self-end rounded-xl border border-borda px-4 py-2.5 text-sm text-texto-suave transition hover:border-marca hover:text-marca"
            >
              Fechar
            </button>
          </div>
        </div>
      ) : null}

      {escolhida ? (
        <RecortarFoto
          arquivo={escolhida}
          enviando={enviando}
          aoCancelar={() => fechar()}
          aoConfirmar={(quadrada, previa) => {
            // A foto cortada aparece na hora, antes de o controle responder.
            setRecem(previa);
            setDispensado(false);
            const dados = new FormData();
            dados.set('mentoradaId', mentoradaId);
            dados.set('foto', quadrada);
            fechar();
            // Fora de uma transição o React avisa que `enviando` não atualiza
            // direito — e é ele que acende a rodinha na câmera.
            startTransition(() => enviar(dados));
          }}
        />
      ) : null}
    </>
  );
}

/**
 * A saudação, com o lápis ao lado do nome.
 *
 * O campo traz o nome inteiro, mas a saudação mostra só o primeiro: é por isso
 * que a linha de ajuda existe. Sem ela, quem escreveu "Daniella Gdanski" salva,
 * lê "Seja bem-vinda, Daniella" e acha que o sobrenome se perdeu.
 */
export function NomeDaCliente({
  mentoradaId,
  nome,
  editavel = false,
  demonstracao = false,
}: {
  mentoradaId: string;
  /** O nome inteiro, como está no controle. */
  nome: string;
  editavel?: boolean;
  /** Na prévia o campo abre e fecha, mas não grava. */
  demonstracao?: boolean;
}) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const campo = useRef<HTMLInputElement>(null);

  const [estado, enviar, enviando] = useActionState(
    async (anterior: typeof PERFIL_PARADO, form: FormData) => {
      if (demonstracao) {
        setAberto(false);
        return { ok: true as const };
      }
      const resposta = await salvarNomeDaCliente(anterior, form);
      if (resposta.ok) {
        setAberto(false);
        router.refresh();
      }
      return resposta;
    },
    PERFIL_PARADO,
  );

  useEffect(() => {
    if (aberto) campo.current?.select();
  }, [aberto]);

  const primeiro = nome.split(' ')[0];

  if (!editavel || !aberto) {
    return (
      <>
      {/* O lápis anda no fluxo do texto, logo depois do nome. Como item de
          um flex ele descia para uma linha só dele quando a saudação quebrava,
          e ficava um botão órfão embaixo do nome. */}
      <h1 className="display text-2xl leading-snug sm:text-3xl">
        Seja bem-vinda, <em className="italic">{primeiro}</em>
        {editavel ? (
          <button
            type="button"
            onClick={() => setAberto(true)}
            title="Trocar o seu nome"
            className="ml-1.5 inline-flex translate-y-[-2px] rounded-lg p-1.5 align-middle text-texto-suave transition hover:bg-superficie-2 hover:text-marca"
          >
            <Pencil aria-hidden size={15} />
            <span className="sr-only">Trocar o seu nome</span>
          </button>
        ) : null}
      </h1>
      </>
    );
  }

  return (
    <form action={enviar}>
      <input type="hidden" name="mentoradaId" value={mentoradaId} />
      <label htmlFor="nome-da-cliente" className="block text-sm font-medium text-marca">
        Como você quer ser chamada
      </label>

      <div className="mt-2 flex items-center gap-2">
        <input
          id="nome-da-cliente"
          ref={campo}
          name="nome"
          defaultValue={nome}
          maxLength={NOME_MAXIMO}
          required
          disabled={enviando}
          onKeyDown={(e) => e.key === 'Escape' && setAberto(false)}
          className="min-w-0 flex-1 rounded-xl border border-borda bg-superficie px-4 py-2 text-[15px] text-marca outline-none focus:border-marca disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={enviando}
          title="Salvar"
          className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-marca text-marca-contraste transition hover:opacity-90 disabled:opacity-60"
        >
          {enviando ? (
            <Loader2 aria-hidden size={15} className="animate-spin" />
          ) : (
            <Check aria-hidden size={15} />
          )}
          <span className="sr-only">Salvar</span>
        </button>
        <button
          type="button"
          onClick={() => setAberto(false)}
          disabled={enviando}
          title="Cancelar"
          className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-borda text-texto-suave transition hover:border-marca hover:text-marca disabled:opacity-60"
        >
          <X aria-hidden size={15} />
          <span className="sr-only">Cancelar</span>
        </button>
      </div>

      <p className="mt-2 text-xs text-texto-suave">
        {estado.erro ? (
          <span className="text-parado">{estado.erro}</span>
        ) : (
          'O nome inteiro. Na saudação aparece só o primeiro, e é este nome que o time da La Fortuna vê.'
        )}
      </p>
    </form>
  );
}

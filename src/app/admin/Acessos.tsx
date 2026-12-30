'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Camera, Check, Eye, Loader2, Plus, X } from 'lucide-react';
import { Retrato } from '@/components/Retrato';
import { EtiquetaNotion } from '@/components/EtiquetaNotion';
import {
  alternarAcesso,
  alternarTipo,
  liberarAcesso,
  liberarAcessoTutora,
  removerAcesso,
  removerDoTime,
  removerFoto,
  salvarFoto,
  trocarEmail,
  verComo,
  verComoMentorada,
  type EstadoAcesso,
} from './actions';

const inicial: EstadoAcesso = {};

/**
 * O que impede (ou não) abrir a área de uma cliente.
 *
 * - `pronta`: está no modelo novo, a área existe.
 * - `area-antiga`: a página está no Notion, mas ainda no modelo velho. A área
 *   nova dela não foi montada, e o endereço responde 404.
 * - `sem-pagina`: o acesso ficou aqui e a página saiu do Notion.
 * - `desconhecido`: o controle não respondeu. Na dúvida não se oferece o
 *   botão: oferecer e cair num 404 é pior do que não oferecer.
 * - `sem-area`: o cadastro existe no CRM e ainda não foi ligado a nenhuma
 *   área. É o caso de quem acabou de fechar contrato.
 */
export type EstadoDaArea =
  | 'pronta'
  | 'area-antiga'
  | 'sem-pagina'
  | 'desconhecido'
  | 'sem-area'
  | 'sem-produto';

const PORQUE_NAO: Record<Exclude<EstadoDaArea, 'pronta'>, { texto: string; dica: string }> = {
  'area-antiga': {
    texto: 'ainda na área antiga',
    dica: 'A página dela está no controle, mas no modelo velho. A área nova só abre depois que ela for migrada.',
  },
  'sem-pagina': {
    texto: 'sem página no Notion',
    dica: 'A página dela saiu do Notion ou foi para a lixeira.',
  },
  desconhecido: {
    texto: 'não deu para conferir',
    dica: 'O controle não respondeu agora. Recarregue a página em instantes.',
  },
  'sem-area': {
    texto: 'sem área no controle',
    dica: 'O cadastro dela ainda não foi ligado a uma área de membros. Ligue a área na linha dela no CRM e o acesso passa a poder ser liberado.',
  },
  'sem-produto': {
    texto: 'sem produto no controle',
    dica: 'A área dela está pronta, mas não diz qual programa ela comprou. É o produto que decide o que a área mostra: sem ele, ela não entra. Ligue o produto atual na área dela e o acesso passa a poder ser liberado.',
  },
};

export type Pessoa = {
  id: string;
  nome: string;
  email: string;
  ativa: boolean;
  /** Time interno: administradora vê tudo e mexe nas configurações. */
  admin?: boolean;
  /** Time interno: a página dela na base Tutoras, de onde vem a foto. */
  fotoId?: string | null;
  /**
   * O retrato. No time interno é o enviado à mão, de quem não é tutora; nas
   * clientes é o ícone da página dela no controle.
   */
  foto?: string | null;
  /** Clientes: a página dela no Notion, para abrir a área como ela vê. */
  mentoradaId?: string;
  /** Clientes: a linha dela no CRM, que é onde o e-mail de verdade mora. */
  cadastroId?: string;
  /** Em que pé está a área dela, e por isso se dá para abri-la. */
  area?: EstadoDaArea;
  euMesma?: boolean;
  /** Clientes: como ela está no CRM — Em andamento, Onboarding, Finalizada… */
  status?: string;
  /** Clientes: o programa que ela comprou, sem a edição nem o ano. */
  programa?: string;
  /**
   * Clientes: o ciclo que ela está vivendo.
   *
   * Sai dos ciclos ligados a ela no cadastro — o de maior número. `null` é
   * cadastro sem ciclo nenhum ligado, que a tela diz em vez de esconder.
   */
  ciclo?: string | null;
  /** Clientes: a cor do ciclo no controle, para a etiqueta ser a mesma lá e aqui. */
  corCiclo?: string;
  /**
   * Clientes: o cadastro está no CRM e ainda não virou acesso.
   *
   * Aqui não há interruptor nem linha para apagar: o que existe é o botão de
   * liberar, com o e-mail que o cadastro já traz.
   */
  aLiberar?: boolean;
};

/**
 * O retrato de quem é do time.
 *
 * Quem é tutora tem foto na base Tutoras do Notion e é de lá que ela vem:
 * trocar lá troca aqui. Quem administra e não dá tutoria não tem página
 * nenhuma, então a foto é enviada aqui mesmo, clicando no retrato.
 */
function FotoDoTime({ pessoa }: { pessoa: Pessoa }) {
  const [estado, enviar, enviando] = useActionState(salvarFoto, inicial);
  const router = useRouter();
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    if (estado.ok) router.refresh();
  }, [estado.ok, router]);

  const src = pessoa.foto ?? (pessoa.fotoId ? `/api/fotos/tutoras/${pessoa.fotoId}?tamanho=mini` : null);
  const retrato =
    src && !falhou ? (
      // eslint-disable-next-line @next/next/no-img-element -- já sai reduzida
      <img
        src={src}
        alt=""
        onError={() => setFalhou(true)}
        className="size-9 shrink-0 rounded-full bg-marca-suave object-cover object-top"
      />
    ) : (
      <span
        aria-hidden
        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-marca-suave text-[12px] font-medium text-marca"
      >
        {pessoa.nome.charAt(0)}
      </span>
    );

  // A foto do Notion não se troca por aqui: lá é a fonte.
  if (pessoa.fotoId) return retrato;

  return (
    <div className="shrink-0">
      <form action={enviar}>
        <input type="hidden" name="id" value={pessoa.id} />
        <label
          title={estado.erro || (pessoa.foto ? 'Trocar a foto' : 'Adicionar uma foto')}
          className="relative block cursor-pointer"
        >
          {retrato}
          <span className="absolute -right-0.5 -bottom-0.5 flex size-4 items-center justify-center rounded-full bg-marca text-marca-contraste">
            {enviando ? <Loader2 aria-hidden size={10} className="animate-spin" /> : <Camera aria-hidden size={10} />}
          </span>
          <input
            type="file"
            name="foto"
            accept="image/*"
            disabled={enviando}
            onChange={(e) => e.currentTarget.form?.requestSubmit()}
            className="sr-only"
          />
          <span className="sr-only">Foto de {pessoa.nome}</span>
        </label>
      </form>

      {pessoa.foto ? (
        <form action={removerFoto}>
          <input type="hidden" name="id" value={pessoa.id} />
          <button type="submit" className="mt-1 block w-full text-center text-[10px] text-texto-suave hover:text-marca">
            tirar
          </button>
        </form>
      ) : null}
    </div>
  );
}

/**
 * O tipo de acesso de quem é do time. Troca na hora: o `select` manda o
 * formulário sozinho, sem botão de salvar.
 */
function TipoDeAcesso({ pessoa }: { pessoa: Pessoa }) {
  if (pessoa.euMesma) {
    return <span className="shrink-0 text-[12px] text-texto-suave">você · administradora</span>;
  }

  return (
    <form action={alternarTipo}>
      <input type="hidden" name="id" value={pessoa.id} />
      <select
        name="tipo"
        defaultValue={pessoa.admin ? 'admin' : 'tutora'}
        aria-label={`Tipo de acesso de ${pessoa.nome}`}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className="shrink-0 rounded-lg border border-borda bg-superficie px-2 py-1 text-[12px] outline-none focus:border-marca"
      >
        <option value="admin">Administradora</option>
        <option value="tutora">Tutora</option>
      </select>
    </form>
  );
}

/**
 * O interruptor de acesso: ligado, a pessoa entra; desligado, o cadastro
 * continua aqui mas o login para de funcionar. É um formulário, não um
 * `onChange` — assim a decisão acontece no servidor, que é quem manda.
 */
function Interruptor({ tabela, pessoa }: { tabela: 'tutoras' | 'mentoradas_acesso'; pessoa: Pessoa }) {
  return (
    <form action={alternarAcesso}>
      <input type="hidden" name="tabela" value={tabela} />
      <input type="hidden" name="id" value={pessoa.id} />
      <input type="hidden" name="ativa" value={pessoa.ativa ? 'false' : 'true'} />
      <button
        type="submit"
        role="switch"
        aria-checked={pessoa.ativa}
        aria-label={`${pessoa.ativa ? 'Tirar o acesso de' : 'Dar acesso a'} ${pessoa.nome}`}
        className={`flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition ${
          pessoa.ativa ? 'bg-marca' : 'bg-superficie-2'
        }`}
      >
        <span
          aria-hidden
          className={`size-5 rounded-full bg-superficie shadow-[var(--sombra)] transition-transform ${
            pessoa.ativa ? 'translate-x-5' : ''
          }`}
        />
      </button>
    </form>
  );
}

/**
 * Uma lista de quem entra no app, em colunas.
 *
 * Era uma linha solta por pessoa, com tudo empurrado para a direita. Na tela
 * inteira isso vira um vão de um palmo entre o nome e o botão dele, e o olho
 * perde a linha no meio do caminho. Em colunas cada coisa tem o seu lugar, e
 * a lista inteira se lê de cima para baixo: nome, e-mail, o que a pessoa é,
 * se entra, e o que dá para fazer com ela.
 *
 * O e-mail se edita na própria célula, com um clique. O nome não: ele é o
 * título da página dela no controle, e um nome que se escreve em dois lugares
 * vira dois nomes da mesma pessoa.
 */
export function ListaDeAcessos({
  tabela,
  pessoas,
  removivel,
  comVerComo,
}: {
  tabela: 'tutoras' | 'mentoradas_acesso';
  pessoas: Pessoa[];
  /** Clientes podem sair da lista de vez; o time interno só liga e desliga. */
  removivel?: boolean;
  /** No time interno, o atalho para abrir a área como aquela tutora. */
  comVerComo?: boolean;
}) {
  const doTime = tabela === 'tutoras';

  if (pessoas.length === 0) {
    return <p className="px-5 py-6 text-center text-sm text-texto-suave">Ninguém liberado ainda.</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-borda text-left text-[12px] text-texto-suave">
            {/* Nas clientes o status abre a linha: é por ele que ela é lida. */}
            {doTime ? null : <th className="w-px px-5 py-2 font-normal whitespace-nowrap">Status</th>}
            <th className={`${doTime ? 'px-5' : 'px-3'} py-2 font-normal`}>Nome</th>
            <th className="px-3 py-2 font-normal">E-mail</th>
            {doTime ? (
              <th className="w-px px-3 py-2 font-normal whitespace-nowrap">Tipo de acesso</th>
            ) : (
              <>
                <th className="w-px px-3 py-2 font-normal whitespace-nowrap">Ciclo</th>
                <th className="w-px px-3 py-2 font-normal whitespace-nowrap">Programa</th>
              </>
            )}
            <th className="w-px px-3 py-2 font-normal whitespace-nowrap">Acesso</th>
            <th className="w-px px-3 py-2 font-normal" />
            {removivel ? <th className="w-px px-3 py-2 font-normal" /> : null}
          </tr>
        </thead>

        <tbody className="divide-y divide-borda/60">
          {pessoas.map((p) => (
            <tr key={p.id} className="transition-colors hover:bg-borda/20">
              {doTime ? null : (
                <td className="px-5 py-2 text-[12px] whitespace-nowrap text-texto-suave">
                  {p.status || '—'}
                </td>
              )}

              <td className={`${doTime ? 'px-5' : 'px-3'} py-2`}>
                <div className="flex items-center gap-3">
                  {doTime ? (
                    <FotoDoTime pessoa={p} />
                  ) : (
                    <Retrato nome={p.nome} foto={p.foto ?? null} tamanho="size-7" />
                  )}
                  <span className="font-medium">{p.nome}</span>
                </div>
              </td>

              <td className="px-3 py-2">
                <EmailEditavel key={p.email} tabela={tabela} pessoa={p} />
              </td>

              {doTime ? (
                <td className="px-3 py-2 whitespace-nowrap">
                  <TipoDeAcesso pessoa={p} />
                </td>
              ) : (
                <>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {p.ciclo ? (
                      <EtiquetaNotion texto={p.ciclo} cor={p.corCiclo ?? 'default'} />
                    ) : (
                      <span className="text-[12px] text-texto-suave" title="Nenhum ciclo ligado a ela no cadastro.">
                        —
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-[12px] whitespace-nowrap text-texto-suave">
                    {p.programa || '—'}
                  </td>
                </>
              )}

              <td className="px-3 py-2 whitespace-nowrap">
                {p.aLiberar && p.area !== 'pronta' ? (
                  <span
                    className="text-[12px] whitespace-nowrap text-texto-suave italic"
                    title={p.area ? PORQUE_NAO[p.area].dica : undefined}
                  >
                    {p.area ? PORQUE_NAO[p.area].texto : null}
                  </span>
                ) : p.aLiberar ? (
                  <Liberar pessoa={p} />
                ) : (
                  <div className="flex items-center gap-2">
                    <span className={`text-[12px] ${p.ativa ? 'text-ok' : 'text-texto-suave'}`}>
                      {p.ativa ? 'com acesso' : 'sem acesso'}
                    </span>
                    <Interruptor tabela={tabela} pessoa={p} />
                  </div>
                )}
              </td>

              <td className="px-3 py-2 whitespace-nowrap">
                {!doTime && p.mentoradaId && p.area === 'pronta' ? (
                  <form action={verComoMentorada}>
                    <input type="hidden" name="mentoradaId" value={p.mentoradaId} />
                    <BotaoVerComo />
                  </form>
                ) : null}

                {/* "Ver como" é para tutora: quem administra já enxerga tudo, e
                    o recorte de tutora dela viria vazio. */}
                {comVerComo && !p.euMesma && !p.admin ? (
                  <form action={verComo}>
                    <input type="hidden" name="tutoraId" value={p.id} />
                    <BotaoVerComo />
                  </form>
                ) : null}
              </td>

              {removivel ? (
                <td className="px-3 py-2">
                  {p.euMesma || p.aLiberar ? null : (
                    <form action={doTime ? removerDoTime : removerAcesso}>
                      <input type="hidden" name="id" value={p.id} />
                      <button
                        type="submit"
                        aria-label={`Apagar o acesso de ${p.email}`}
                        title="Apagar da lista"
                        className="rounded-lg p-1.5 text-texto-suave transition hover:text-parado"
                      >
                        <X aria-hidden size={14} />
                      </button>
                    </form>
                  )}
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function BotaoVerComo() {
  return (
    <button
      type="submit"
      title="Abrir a área como ela vê"
      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-borda px-2.5 py-1 text-[12px] text-texto-suave transition hover:border-marca hover:text-marca"
    >
      <Eye aria-hidden size={13} />
      <span className="hidden sm:inline">Ver como</span>
    </button>
  );
}

/**
 * O e-mail, editável onde está.
 *
 * Um clique no endereço abre o campo; Enter salva, Esc desiste. A correção
 * vai para o cadastro no CRM, que é a origem, e não só para a cópia que o app
 * guarda — senão, na leitura seguinte, o errado voltava.
 */
function EmailEditavel({
  tabela,
  pessoa,
}: {
  tabela: 'tutoras' | 'mentoradas_acesso';
  pessoa: Pessoa;
}) {
  const [editando, setEditando] = useState(false);
  const [estado, acao, enviando] = useActionState(trocarEmail, inicial);
  const router = useRouter();

  useEffect(() => {
    if (estado.ok) router.refresh();
  }, [estado.ok, router]);

  // Salvou, fecha. Quem reabre é a própria lista: o valor novo chega do
  // servidor e troca a `key` desta célula, que volta do zero.
  if (!editando || estado.ok) {
    return (
      <span className="flex items-baseline gap-2">
        <button
          type="button"
          onClick={() => setEditando(true)}
          title={`Editar o e-mail de ${pessoa.nome}`}
          className="-mx-1 rounded px-1 text-left text-xs break-all text-texto-suave transition hover:bg-borda/50"
        >
          {pessoa.email || <span className="italic">sem e-mail</span>}
        </button>
        {estado.erro ? <span className="text-[11px] text-parado">{estado.erro}</span> : null}
      </span>
    );
  }

  return (
    <form action={acao} className="flex items-center gap-1.5">
      <input type="hidden" name="tabela" value={tabela} />
      <input type="hidden" name="id" value={pessoa.id} />
      <input type="hidden" name="cadastroId" value={pessoa.cadastroId ?? ''} />
      <input type="hidden" name="temLinha" value={pessoa.aLiberar ? 'nao' : 'sim'} />
      <input
        name="valor"
        type="email"
        defaultValue={pessoa.email}
        autoFocus
        aria-label={`E-mail de ${pessoa.nome}`}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setEditando(false);
        }}
        className="w-full min-w-44 rounded-lg border border-marca bg-superficie px-2 py-1 text-sm outline-none"
      />
      <button
        type="submit"
        disabled={enviando}
        title="Salvar"
        className="rounded-lg p-1 text-texto-suave transition hover:text-marca disabled:opacity-40"
      >
        {enviando ? <Loader2 aria-hidden size={14} className="animate-spin" /> : <Check aria-hidden size={14} />}
      </button>
      <button
        type="button"
        onClick={() => setEditando(false)}
        title="Deixar como estava"
        className="rounded-lg p-1 text-texto-suave transition hover:text-parado"
      >
        <X aria-hidden size={14} />
      </button>
    </form>
  );
}

/**
 * Libera o acesso de um cadastro do CRM, com o e-mail que ele já traz.
 *
 * É a mesma ação do formulário de baixo, só que sem redigitar nada: a dupla
 * cliente/e-mail já veio do controle. Libera uma, e a lista chega de novo do
 * servidor para a linha trocar de estado.
 */
function Liberar({ pessoa }: { pessoa: Pessoa }) {
  const [estado, acao, enviando] = useActionState(liberarAcesso, inicial);
  // Liberar manda o e-mail de boas-vindas na hora. Um clique sem querer numa
  // lista de trinta e cinco nomes é uma mensagem na caixa de uma cliente, e
  // não há como buscá-la de volta: por isso o segundo clique.
  const [confirmando, setConfirmando] = useState(false);
  const formulario = useRef<HTMLFormElement>(null);
  const router = useRouter();
  useEffect(() => {
    if (estado.ok) router.refresh();
  }, [estado.ok, router]);

  const pronta = pessoa.area === 'pronta';

  return (
    <form ref={formulario} action={acao} className="flex shrink-0 items-center gap-2">
      <input type="hidden" name="mentoradaId" value={pessoa.mentoradaId ?? ''} />
      <input type="hidden" name="email" value={pessoa.email} />
      {/* O motivo por escrito: "não deu" obrigava a passar o mouse para saber. */}
      {estado.erro ? <span className="max-w-44 text-[12px] text-parado">{estado.erro}</span> : null}
      {confirmando ? (
        <button
          type="button"
          onClick={() => setConfirmando(false)}
          className="rounded-lg px-1.5 py-1 text-[12px] text-texto-suave transition hover:text-marca"
        >
          deixa
        </button>
      ) : null}
      {/* O botão nunca vira 'submit'.
          Quando ele trocava de tipo no próprio clique, o primeiro clique já
          enviava: o React troca o tipo antes de o navegador decidir o que o
          clique faz, e o navegador via "enviar" onde o olho via "Liberar".
          Era um e-mail na caixa da cliente com um clique só, justamente o que
          a confirmação existe para impedir. Agora o envio é pedido aqui
          dentro, e só no segundo clique. */}
      <button
        type="button"
        onClick={() => (confirmando ? formulario.current?.requestSubmit() : setConfirmando(true))}
        disabled={enviando || !pronta}
        title={
          !pronta
            ? 'A área dela ainda não está pronta.'
            : confirmando
              ? `Libera e manda o e-mail de boas-vindas para ${pessoa.email}`
              : `Liberar o acesso de ${pessoa.email}`
        }
        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[12px] transition disabled:opacity-40 ${
          confirmando
            ? 'border-marca bg-marca text-superficie'
            : 'border-borda text-texto-suave hover:border-marca hover:text-marca'
        }`}
      >
        {enviando ? <Loader2 aria-hidden size={13} className="animate-spin" /> : <Plus aria-hidden size={13} />}
        {confirmando ? 'Liberar e avisar' : 'Liberar'}
      </button>
    </form>
  );
}

/**
 * Libera mais alguém. Quem é a pessoa sai de uma lista do Notion — é o
 * cadastro de lá que recorta o que ela vê —, e o e-mail é digitado aqui.
 */
export function NovoAcesso({
  tipo,
  pessoas,
}: {
  tipo: 'tutora' | 'cliente';
  /** As opções do Notion: tutoras do HUB ou mentoradas do modelo novo. */
  pessoas: { id: string; nome: string }[];
}) {
  const doTime = tipo === 'tutora';
  const [estado, acao, enviando] = useActionState(doTime ? liberarAcessoTutora : liberarAcesso, inicial);
  // No time, quem dá tutoria sai da lista do Notion (é de lá que vem o recorte
  // dela); quem só administra tem o nome digitado aqui mesmo.
  const [comoAdmin, setComoAdmin] = useState(false);

  // Depois de liberar, a lista acima precisa chegar de novo do servidor: sem
  // isso a pessoa recém-liberada só aparece quando alguém recarrega a página.
  const router = useRouter();
  useEffect(() => {
    if (estado.ok) router.refresh();
  }, [estado.ok, router]);

  return (
    <form action={acao} className="flex flex-wrap items-center gap-2 border-t border-borda px-5 py-3">
      {doTime ? (
        <select
          name="tipo"
          defaultValue="tutora"
          onChange={(e) => setComoAdmin(e.currentTarget.value === 'admin')}
          aria-label="Tipo de acesso"
          className="shrink-0 rounded-lg border border-borda bg-superficie px-3 py-1.5 text-sm outline-none focus:border-marca"
        >
          <option value="tutora">Tutora</option>
          <option value="admin">Administradora</option>
        </select>
      ) : null}

      {doTime && comoAdmin ? (
        <input
          type="text"
          name="nome"
          required
          placeholder="nome de quem entra"
          className="min-w-0 flex-1 rounded-lg border border-borda bg-superficie px-3 py-1.5 text-sm outline-none focus:border-marca"
        />
      ) : (
        <select
          name={doTime ? 'tutoraId' : 'mentoradaId'}
          required
          defaultValue=""
          aria-label={doTime ? 'Quem é, no HUB de tutoras' : 'Qual mentorada'}
          className="min-w-0 flex-1 rounded-lg border border-borda bg-superficie px-3 py-1.5 text-sm outline-none focus:border-marca"
        >
          <option value="" disabled>
            {doTime ? 'Escolha a tutora' : 'Escolha a mentorada'}
          </option>
          {pessoas.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nome}
            </option>
          ))}
        </select>
      )}

      <input
        type="email"
        name="email"
        required
        placeholder="e-mail de acesso"
        className="min-w-0 flex-1 rounded-lg border border-borda bg-superficie px-3 py-1.5 text-sm outline-none focus:border-marca"
      />

      <button
        type="submit"
        disabled={enviando}
        className="inline-flex items-center gap-1.5 rounded-lg bg-marca px-3 py-1.5 text-xs font-medium text-marca-contraste transition hover:opacity-90 disabled:opacity-60"
      >
        {enviando ? <Loader2 aria-hidden size={12} className="animate-spin" /> : <Plus aria-hidden size={12} />}
        Liberar
      </button>

      <p aria-live="polite" className="w-full text-xs">
        {estado.erro ? <span className="text-parado">{estado.erro}</span> : null}
        {estado.ok ? <span className="text-ok">{estado.ok}</span> : null}
      </p>
    </form>
  );
}

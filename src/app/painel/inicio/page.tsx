import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { exigirSessao } from '@/lib/session';
import { SEM_MENTORIA, mesSeguinte, emReais, perfilDaTutora, mentoriasDe, porMes, sessoesDaTutora } from '@/lib/notion/tutora';
import { panoramaDasTutorias, proximasDaTutora, temUsuarioNoNotion } from '@/lib/notion/tutorias';
import { hojeEmSaoPaulo } from '@/lib/hoje';
import { carteiraDaTutora, normalizarId } from '@/lib/notion/carteira';
import { tutorasDoHub } from '@/lib/notion/hub';
import { AvisoNotion } from '@/components/AvisoNotion';
import { Etiqueta } from '@/components/Etiqueta';
import { SeletorDeAno } from '@/components/area-mentorada/SeletorDeAno';
import { EtiquetaNotion } from '@/components/EtiquetaNotion';
import { GraficoMeses } from '@/components/GraficoMeses';
import { ValorSecreto } from '@/components/painel/ValorSecreto';
import { Retrato } from '@/components/Retrato';
import { MESES_DO_ANO, ResumoDoTime } from '@/components/painel/ResumoDoTime';
import { Secao, Vazio } from '@/components/painel/Secao';

export const dynamic = 'force-dynamic';

export default async function InicioPage({
  searchParams,
}: {
  searchParams: Promise<{ ano?: string }>;
}) {
  const sessao = await exigirSessao();
  const { ano: anoPedido } = await searchParams;

  // Quem administra abre no resumo do time, sempre. A leitura de tutora dela
  // mesma saiu da barra: quem administra e dá tutoria olha a própria carteira
  // pela lista de mentoradas, como olha a de qualquer outra.
  const daCasa = sessao.real.is_admin && !sessao.verComo;
  const tutoraId = daCasa ? null : sessao.tutora.notion_tutora_page_id || null;

  // Quem não dá tutoria vê o time, e aí precisa da lista de tutoras para
  // dizer quem fez o quê.
  let perfil, sessoes, proximas, mentoradas, tutoras, panorama;
  try {
    [perfil, sessoes, proximas, mentoradas, tutoras, panorama] = await Promise.all([
      perfilDaTutora(tutoraId),
      sessoesDaTutora(tutoraId),
      proximasDaTutora(tutoraId),
      // A carteira inteira, não só o modelo novo: é dela que sai o nome da
      // mentorada de cada sessão.
      carteiraDaTutora().catch(() => []),
      tutoraId ? Promise.resolve([]) : tutorasDoHub().catch(() => []),
      // O que falta agendar e quem não tem linha nenhuma: é o resumo do time,
      // então só quem vê o time paga a leitura.
      tutoraId
        ? Promise.resolve({ aAgendar: [], comAlgumaLinha: [] })
        : panoramaDasTutorias().catch(() => ({ aAgendar: [], comAlgumaLinha: [] })),
    ]);
  } catch (erro) {
    return <AvisoNotion erro={erro} detalhar={sessao.real.is_admin} />;
  }

  // Os botões de ano vêm do que ela já fez; o padrão é o ano corrente, e sem
  // tutoria nele, o último em que houve.
  const anos = [...new Set(sessoes.map((s) => s.data?.slice(0, 4)).filter(Boolean) as string[])].sort().reverse();
  const anoAtual = new Date().getFullYear().toString();
  const ano = anoPedido && anos.includes(anoPedido) ? anoPedido : (anos.includes(anoAtual) ? anoAtual : (anos[0] ?? anoAtual));

  const doAno = sessoes.filter((s) => s.data?.startsWith(ano));
  const meses = porMes(doAno);
  const mentorias = mentoriasDe(doAno);

  /**
   * "Recebido" é dinheiro que caiu na conta, não sessão dada: a tutora recebe as
   * sessões de um mês no mês seguinte. Então o ano de recebimento vai de
   * dezembro do ano anterior a novembro deste — as sessões de dezembro entram no
   * ano que vem. O gráfico continua pelo mês em que a sessão foi realizada.
   */
  const recebidasNoAno = sessoes.filter((s) => s.data && mesSeguinte(s.data.slice(0, 7)).startsWith(ano));
  const comValor = recebidasNoAno.some((s) => s.valor !== null);
  const total = comValor ? recebidasNoAno.reduce((soma, s) => soma + (s.valor ?? 0), 0) : null;
  const janelaDoRecebido = `sessões de ${rotuloCurtoDoMes(`${Number(ano) - 1}-12`)} a ${rotuloCurtoDoMes(`${ano}-11`)}`;

  const agora = new Date().toISOString().slice(0, 7);
  const esteMes = meses.find((m) => m.chave === agora);

  const cronologico = [...meses].reverse();
  // O pagamento cai no mês seguinte ao da sessão.
  const aReceber = esteMes?.valorEmReais ?? null;
  const mesQueVem = rotuloCurtoDoMes(mesSeguinte(agora));

  // Quantas mentoradas diferentes ela atendeu no ano, e a média por mês dos
  // meses em que houve tutoria (dividir pelo ano inteiro esconderia o ritmo).
  const atendidas = new Set(doAno.flatMap((s) => s.mentoradaIds)).size;

  // Quantas tutorias em cada produto, da maior para a menor.
  // Sessão sem mentoria preenchida no controle não vira produto: viraria um
  // cartão dizendo "sem mentoria", que não informa nada.
  const porProduto = mentorias
    .filter((m) => m !== SEM_MENTORIA)
    .map((nome) => ({ nome, total: doAno.filter((s) => s.mentoria === nome).length }))
    .sort((a, b) => b.total - a.total);
  const media = meses.length ? Math.round((doAno.length / meses.length) * 10) / 10 : 0;

  // Programa e Mentoria são a mesma pergunta feita duas vezes ("de que produto
  // você é tutora?"), e vinham repetindo item. Viram um campo só, sem repetição.
  const tutoraDe = [
    ...new Set(
      [perfil?.programa, perfil?.mentoria]
        .filter(Boolean)
        .flatMap((v) => v!.split(',').map((x) => x.trim()))
        .filter(Boolean),
    ),
  ].join(', ');

  // Onde ela atua, junto do nome: as especialidades como etiqueta e, ao lado,
  // os produtos de que ela é tutora, que são marcas e aparecem como marcas.
  const emLista = (valor: string) =>
    valor
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean);
  const especialidades = emLista(perfil?.especialidades ?? '');
  const programas = emLista(tutoraDe);
  const semUsuario = sessoes.length === 0 && (await temUsuarioNoNotion(sessao.tutora.email)) === false;

  // O nome da mentorada de cada sessão: a sessão guarda só o ID da página dela.
  const nomes = new Map(mentoradas.map((m) => [normalizarId(m.id), m]));
  // Sessão sem mentorada não é tutoria de ninguém (as da própria Fernanda, por
  // exemplo): fica de fora da agenda da tutora.
  // Quem dá a tutoria, pelo id da página dela na base Tutoras.
  const doTime = new Map(tutoras.map((t) => [normalizarId(t.id), t]));
  const quemDa = (ids: string[]) => ids.map((id) => doTime.get(normalizarId(id))).find(Boolean) ?? null;

  const comMentorada = proximas
    .filter((t) => t.mentoradaIds.length > 0)
    .map((t) => {
      const dela = t.mentoradaIds.map((id) => nomes.get(normalizarId(id))).find(Boolean);
      // O retrato dela vem junto: a tutora reconhece a mentorada pelo rosto
      // antes de ler o nome, e é o mesmo retrato da lista ao lado.
      const quem = quemDa(t.tutoraIds);
      return {
        ...t,
        mentorada: dela?.nome ?? '',
        mentoradaId: dela?.id ?? null,
        foto: dela?.foto ?? null,
        tutora: quem?.nome ?? '',
        fotoDaTutora: quem?.foto ?? quem?.fotoDeReserva ?? null,
      };
    });

  // Sessão cuja data já passou e que ninguém fechou não é "próxima": ela sai da
  // agenda e vai para uma lista própria, para a tutora dizer se aconteceu ou
  // não. Sai da agenda, mas não sai da tela. As duas listas só têm encontro
  // marcado: o que falta agendar fica na página da mentorada, não aqui.
  const hoje = hojeEmSaoPaulo();
  const passouDaData = comMentorada.filter((t) => t.data !== null && t.data.slice(0, 10) < hoje);
  const daquiParaFrente = comMentorada.filter((t) => t.data === null || t.data.slice(0, 10) >= hoje);
  // No resumo do time a lista é de tutoria mesmo. Check-in, planejamento e
  // call SOS são encontros do time, mas não é deles que esta tela fala.
  const agenda = (tutoraId ? daquiParaFrente : daquiParaFrente.filter((t) => ehTutoria(t.tipo))).slice(0, 8);

  // O ranking do time: quem atendeu quanto no ano, e o que já está marcado.
  const porTutora = tutoraId
    ? []
    : tutoras
        .map((t) => {
          const dela = (s: { tutoraIds: string[] }) => s.tutoraIds.some((id) => normalizarId(id) === normalizarId(t.id));
          return {
            id: t.id,
            nome: t.nome,
            foto: t.foto ?? t.fotoDeReserva,
            feitas: doAno.filter(dela).length,
            marcadas: proximas.filter(dela).length,
          };
        })
        .filter((t) => t.feitas > 0 || t.marcadas > 0)
        .sort((a, b) => b.feitas - a.feitas || b.marcadas - a.marcadas);

  const maior = porTutora[0]?.feitas ?? 0;

  // ---------- O que falta fazer, que é o resumo do time ----------

  // Sem mês previsto no controle não dá para dizer quando: a linha existe, mas
  // não é tarefa de ninguém esta semana. A lista de verdade é a que tem mês.
  const aAgendar = panorama.aAgendar.map((t) => {
    const dela = t.mentoradaIds.map((id) => nomes.get(normalizarId(id))).find(Boolean);
    const quem = quemDa(t.tutoraIds);
    return {
      ...t,
      mentorada: dela?.nome ?? '',
      foto: dela?.foto ?? null,
      tutora: quem?.nome ?? '',
    };
  });

  const mesDeHoje = Number(hoje.slice(5, 7));
  const seguinte = mesDeHoje === 12 ? 1 : mesDeHoje + 1;
  // O resto do ano fica em uma linha de contagem: a tela é do que vem agora.
  const maisAdiante = MESES_DO_ANO.map((nome, i) => ({ nome, numero: i + 1 }))
    .filter((m) => m.numero !== mesDeHoje && m.numero !== seguinte)
    .map((m) => ({ ...m, total: aAgendar.filter((t) => t.numeroDoMes === m.numero).length }))
    .filter((m) => m.total > 0);

  // Quem não tem tutoria marcada daqui para a frente. Check-in marcado não
  // conta: a pergunta é sobre tutoria.
  const comTutoriaMarcada = new Set(
    daquiParaFrente
      .filter((t) => ehTutoria(t.tipo) && t.data !== null)
      .flatMap((t) => t.mentoradaIds.map(normalizarId)),
  );
  const semMarcado = mentoradas.filter((m) => !comTutoriaMarcada.has(normalizarId(m.id)));

  // E quem não tem linha nenhuma no controle, que é furo de cadastro.
  const comLinha = new Set(panorama.comAlgumaLinha.map(normalizarId));
  const semLinha = mentoradas.filter((m) => !comLinha.has(normalizarId(m.id)));

  return (
    <div>
      {/* Sem perfil (quem administra e não dá tutoria), o cabeçalho é um olá. */}
      {tutoraId === null ? (
        <div className="mb-10 border-b border-borda pb-7">
          <h1 className="display text-4xl leading-tight italic">Olá, {sessao.real.nome.split(' ')[0]}.</h1>
          <p className="mt-2 text-sm text-texto-suave">O que o time de tutoras vem entregando.</p>
        </div>
      ) : (
      <div className="mb-10 flex items-center gap-5 border-b border-borda pb-7">
        {perfil?.foto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={perfil.foto}
            alt=""
            className="size-20 shrink-0 rounded-full border border-borda object-cover"
          />
        ) : null}
        <div className="min-w-0">
          <h1 className="display text-4xl leading-tight italic">{perfil?.nome || sessao.tutora.nome}</h1>
          {/* O que ela faz, não como o cadastro dela está: a área do método e
              as especialidades. O status fica para o administrativo. */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {especialidades.map((e) => (
              <Etiqueta key={e} texto={e} />
            ))}
          </div>

          {programas.length > 0 ? (
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
              {programas.map((p) => (
                <Programa key={p} nome={p} />
              ))}
            </div>
          ) : null}
        </div>
      </div>
      )}

      {passouDaData.length > 0 ? (
        <Secao
          titulo="Passaram da data"
          nota="Estavam marcadas e continuam em aberto. Diga se aconteceram ou não para elas saírem daqui."
        >
          <ul className="divide-y divide-borda overflow-hidden rounded-xl border border-borda bg-superficie">
            {passouDaData.map((t) => (
              <li key={t.id}>
                <Agendada tutoria={t} />
              </li>
            ))}
          </ul>
        </Secao>
      ) : null}

      <Secao
        titulo={tutoraId ? 'Suas próximas tutorias' : 'Próximas tutorias do time'}
        nota={tutoraId ? undefined : 'Só tutoria: check-in, planejamento e call SOS ficam de fora.'}
      >
        {agenda.length === 0 ? (
          <Vazio>Nada agendado por enquanto.</Vazio>
        ) : (
          <ul className="divide-y divide-borda overflow-hidden rounded-xl border border-borda bg-superficie">
            {agenda.map((t) => (
              <li key={t.id}>{tutoraId ? <Agendada tutoria={t} /> : <Proxima tutoria={t} />}</li>
            ))}
          </ul>
        )}
      </Secao>

      {tutoraId === null ? (
        <ResumoDoTime
          aAgendar={aAgendar}
          mesDeHoje={mesDeHoje}
          seguinte={seguinte}
          maisAdiante={maisAdiante}
          semMarcado={semMarcado.map((m) => ({ id: m.id, nome: m.nome, foto: m.foto }))}
          semLinha={semLinha.map((m) => m.nome)}
        />
      ) : null}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="rotulo text-[13px] text-texto-suave">{tutoraId ? 'Seu ano' : 'O ano do time'}</h2>
        <SeletorDeAno anos={anos} selecionado={ano} caminho="/painel/inicio" mesmoComUm />
      </div>

      <div className="mb-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Numero rotulo={`Tutorias em ${ano}`} valor={String(doAno.length)} nota={`média de ${media} por mês`} />
        <Numero rotulo="Neste mês" valor={String(esteMes?.sessoes ?? 0)} />
        <Numero rotulo="Mentoradas atendidas" valor={String(atendidas)} nota={`no ano de ${ano}`} />
        {tutoraId === null ? (
          <Numero rotulo="Tutoras atendendo" valor={String(porTutora.length)} nota={`com tutoria em ${ano}`} />
        ) : null}
        {total !== null ? <Numero rotulo={`Recebido em ${ano}`} valor={emReais(total)} nota={janelaDoRecebido} dinheiro /> : null}
        {aReceber ? <Numero rotulo={`A receber em ${mesQueVem}`} valor={aReceber} nota="das sessões deste mês" dinheiro /> : null}

        {porProduto.length > 0 ? (
          <div className="rounded-xl border border-borda bg-superficie p-5 sm:col-span-2 xl:col-span-1">
            <p className="rotulo text-[12px] text-destaque">Tutorias por produto</p>
            <ul className="mt-3 space-y-2.5">
              {porProduto.map((p) => (
                <li key={p.nome} className="flex items-center gap-3">
                  <Programa nome={p.nome} />
                  <span className="display ml-auto text-2xl leading-none">{p.total}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      {porTutora.length > 0 ? (
        <Secao titulo="Quem está atendendo" nota={`Tutorias realizadas em ${ano} e o que já está marcado.`}>
          <ul className="divide-y divide-borda overflow-hidden rounded-xl border border-borda bg-superficie">
            {porTutora.map((t) => (
              <li key={t.id} className="flex items-center gap-3 px-5 py-3">
                {t.foto ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={t.foto} alt="" className="size-9 shrink-0 rounded-full object-cover object-top" />
                ) : (
                  <span
                    aria-hidden
                    className="flex size-9 shrink-0 items-center justify-center rounded-full bg-marca-suave text-[12px] font-medium text-marca"
                  >
                    {t.nome.charAt(0)}
                  </span>
                )}

                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{t.nome}</span>
                  {/* A barra é a mesma conta do número, só que de relance. */}
                  <span aria-hidden className="mt-1.5 block h-1.5 w-full max-w-60 overflow-hidden rounded-full bg-superficie-2">
                    <span
                      className="block h-full rounded-full bg-marca"
                      style={{ width: `${maior > 0 ? Math.round((t.feitas / maior) * 100) : 0}%` }}
                    />
                  </span>
                </span>

                <span className="shrink-0 text-right">
                  <span className="display block text-2xl leading-none">{t.feitas}</span>
                  <span className="mt-1 block text-[11px] text-texto-suave">
                    {t.marcadas > 0 ? `${t.marcadas} marcada${t.marcadas > 1 ? 's' : ''}` : 'nada marcado'}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </Secao>
      ) : null}

      {tutoraId === null ? null : (
      <Secao titulo="Tutorias realizadas por mês" nota="Cada barra abre por mentoria.">
        {meses.length === 0 ? (
          <Vazio>
            {semUsuario
              ? 'Não encontrei tutorias suas no controle. Confira se o e-mail cadastrado aqui é o mesmo da sua conta no Notion.'
              : 'Nenhuma tutoria realizada ainda.'}
          </Vazio>
        ) : (
          <GraficoMeses meses={cronologico} tipo="volume" mentorias={mentorias} />
        )}
      </Secao>
      )}
    </div>
  );
}

/** Uma tutoria do time que já tem dia: quando, com quem e quem vai dar. */
function Proxima({
  tutoria,
}: {
  tutoria: { data: string | null; mentorada: string; foto: string | null; tutora: string; sessao: string };
}) {
  return (
    <span className="flex items-center gap-3 px-5 py-3">
      <span className="w-24 shrink-0 text-sm tabular-nums">
        {tutoria.data ? tutoria.data.slice(0, 10).split('-').reverse().join('/') : 'sem data'}
      </span>
      <Retrato nome={tutoria.mentorada} foto={tutoria.foto} tamanho="size-7" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{tutoria.mentorada}</span>
        <span className="block text-xs text-texto-suave">{tutoria.sessao}</span>
      </span>
      <span className={`shrink-0 text-sm ${tutoria.tutora ? '' : 'text-parado'}`}>
        {tutoria.tutora || 'sem tutora'}
      </span>
    </span>
  );
}

/** Tutoria mesmo, e não check-in, planejamento ou call SOS. */
function ehTutoria(tipo: string): boolean {
  return tipo.trim().toLowerCase() === 'tutoria';
}



function Numero({
  rotulo,
  valor,
  nota,
  dinheiro = false,
}: {
  rotulo: string;
  valor: string;
  nota?: string;
  /** Valor em dinheiro: entra escondido e só aparece se ela tocar no olho. */
  dinheiro?: boolean;
}) {
  return (
    <div className="rounded-xl border border-borda bg-superficie p-5">
      <p className="rotulo text-[11px] text-destaque">{rotulo}</p>
      {dinheiro ? (
        <ValorSecreto valor={valor} />
      ) : (
        <p className="display mt-2 text-3xl leading-none">{valor}</p>
      )}
      {nota ? <p className="mt-2 text-xs text-texto-suave">{nota}</p> : null}
    </div>
  );
}

/** "2026-10" -> "out/26", para caber no rótulo de um número. */
function rotuloCurtoDoMes(chave: string): string {
  const [ano, mes] = chave.split('-');
  const nomes = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  return `${nomes[Number(mes) - 1] ?? mes}/${ano.slice(2)}`;
}

/** Uma sessão que ainda vai acontecer: quando, com quem e o que é. */
function Agendada({
  tutoria,
}: {
  tutoria: {
    sessao: string;
    status: string;
    corStatus: string;
    data: string | null;
    mentorada: string;
    mentoradaId: string | null;
    foto: string | null;
  };
}) {
  const miolo = (
    <>
      <span className="w-24 shrink-0 text-sm tabular-nums">
        {tutoria.data ? tutoria.data.slice(0, 10).split('-').reverse().join('/') : 'sem data'}
      </span>
      {tutoria.mentorada ? (
        <Retrato nome={tutoria.mentorada} foto={tutoria.foto} tamanho="size-7" />
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{tutoria.mentorada || tutoria.sessao}</span>
        {tutoria.mentorada ? <span className="block text-xs text-texto-suave">{tutoria.sessao}</span> : null}
      </span>
      <EtiquetaNotion texto={tutoria.status} cor={tutoria.corStatus} />
    </>
  );

  if (!tutoria.mentoradaId) {
    return <span className="flex items-center gap-3 px-5 py-3">{miolo}</span>;
  }

  return (
    <Link href={`/painel/${tutoria.mentoradaId}`} className="flex items-center gap-3 px-5 py-3 transition hover:bg-fundo">
      {miolo}
      <ChevronRight aria-hidden size={14} className="shrink-0 text-texto-suave" />
    </Link>
  );
}

/**
 * Um produto de que ela é tutora: My Partner, Pronta Para Fazer Dinheiro.
 *
 * Cada um tem o próprio símbolo, que é como a tutora reconhece o produto. Os
 * arquivos são os oficiais da marca, no café; no tema escuro eles invertem,
 * como o logotipo da La Fortuna.
 */
const SIMBOLOS: { contem: RegExp; arquivo: string }[] = [
  { contem: /my\s*partner/i, arquivo: '/marca/produtos/my-partner.png' },
  { contem: /pronta.*dinheiro/i, arquivo: '/marca/produtos/ppfd.png' },
];

function Programa({ nome }: { nome: string }) {
  const simbolo = SIMBOLOS.find((s) => s.contem.test(nome))?.arquivo;

  return (
    <span className="flex items-center gap-2 text-sm">
      {simbolo ? (
        // eslint-disable-next-line @next/next/no-img-element -- símbolo pequeno, sem ganho em otimizar
        <img src={simbolo} alt="" className="logo-marca h-6 w-auto shrink-0" />
      ) : null}
      {nome}
    </span>
  );
}

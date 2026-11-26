import 'server-only';
import { urlDaPorta, type Porta } from '@/lib/portas';

/**
 * O e-mail que avisa alguém de que o acesso dela está pronto.
 *
 * Sai uma vez só, na hora em que o acesso é liberado no administrativo. Antes
 * dele, quem era cadastrada não recebia nada: ficava esperando um aviso por
 * fora, no WhatsApp, e o sistema existia sem ela saber.
 *
 * Ele não carrega link de entrada de propósito. O link do Supabase vence em
 * uma hora, e um acesso liberado hoje costuma ser aberto amanhã: a pessoa
 * clicaria num link morto e o primeiro encontro dela com o sistema seria um
 * erro. Aqui vai só o endereço da porta, que não vence nunca, e lá ela pede o
 * código quando quiser entrar.
 */

/** O endereço de onde saem as imagens do e-mail. Precisa ser público. */
const SITE = 'https://tutorias.lafortunaacademy.com.br';

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
};

/** Nome digitado por gente vai para dentro de HTML: escapar não é opcional. */
const escapar = (t: string) => t.replace(/[&<>"]/g, (c) => ESCAPES[c]);

const primeiroNome = (nome: string) => nome.trim().split(/\s+/)[0] ?? '';

/** O que cada público encontra do outro lado da porta. */
const CONVITE: Record<Porta, { titulo: string; oQueTem: string }> = {
  clientes: {
    titulo: 'Sua área está pronta',
    oQueTem:
      'É onde fica a sua mentoria inteira: o mapa do seu negócio, os projetos em ' +
      'andamento, os próximos encontros, suas tarefas e seus resultados.',
  },
  tutoras: {
    titulo: 'Seu acesso de tutora está pronto',
    oQueTem:
      'É onde ficam as suas mentoradas: o que cada uma está trabalhando, as ' +
      'sessões combinadas e as tarefas de cada tutoria.',
  },
  equipe: {
    titulo: 'Seu acesso ao sistema está pronto',
    oQueTem:
      'É onde fica a operação da mentoria: as clientes, o time de tutoras e o ' +
      'andamento de cada tutoria.',
  },
};

export type BoasVindas = { nome: string; email: string; porta: Porta };

/** O assunto, o texto puro e o HTML do e-mail, prontos para enviar. */
export function emailDeBoasVindas({ nome, email, porta }: BoasVindas) {
  const { titulo, oQueTem } = CONVITE[porta];
  const url = urlDaPorta(porta, email);
  const saudacao = primeiroNome(nome) ? `Oi, ${primeiroNome(nome)}.` : 'Oi.';

  const texto = [
    saudacao,
    '',
    `${titulo}.`,
    '',
    oQueTem,
    '',
    `Entre por aqui: ${url}`,
    '',
    `Aqui não tem senha. Na tela de entrada você digita ${email} e recebe, no mesmo instante, ` +
      'um link de acesso e um código de seis dígitos. Qualquer um dos dois abre a porta.',
    '',
    'La Fortuna Academy',
  ].join('\n');

  return { assunto: titulo, texto, html: moldura({ saudacao, titulo, oQueTem, url, email }) };
}

/**
 * O desenho do e-mail, igual ao do link de acesso: a estampa, a marca, um
 * título em serifa e um botão.
 *
 * HTML de e-mail é antiquado de propósito: tabela em vez de grade, estilo em
 * cada tag, cor declarada em toda parte. É o que o Gmail e o Outlook entendem,
 * e é o que segura o desenho quando o programa de e-mail tenta inverter as
 * cores sozinho.
 */
function moldura({
  saudacao,
  titulo,
  oQueTem,
  url,
  email,
}: {
  saudacao: string;
  titulo: string;
  oQueTem: string;
  url: string;
  email: string;
}): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f5f2e9" style="background:#f5f2e9;margin:0;padding:40px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;">
  <tr>
    <td align="center">

      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="margin:0 auto;max-width:480px;background:#ffffff;border:1px solid #e8e1d3;border-radius:18px;">

        <tr>
          <td height="56" bgcolor="#4b3424" style="padding:0;line-height:0;font-size:0;height:56px;background:#4b3424;border-radius:17px 17px 0 0;">
            <img src="${SITE}/marca/estampa-faixa.png" alt="" width="480" style="display:block;width:100%;max-width:480px;height:auto;border:0;border-radius:17px 17px 0 0;" />
          </td>
        </tr>

        <tr>
          <td align="center" style="padding:30px 32px 0 32px;text-align:center;">
            <img src="${SITE}/marca/la-fortuna-email.png" alt="La Fortuna Academy" width="132" align="center" style="display:block;margin:0 auto;width:132px;max-width:52%;height:auto;border:0;" />
          </td>
        </tr>

        <tr>
          <td style="padding:26px 32px 0 32px;">
            <p style="margin:0;font-size:15px;line-height:1.6;color:#5c4c3d;">${escapar(saudacao)}</p>
            <p style="margin:14px 0 0 0;font-family:Georgia,'Times New Roman',serif;font-size:26px;line-height:1.25;color:#2e231c;">${escapar(titulo)}</p>
            <p style="margin:12px 0 0 0;font-size:15px;line-height:1.6;color:#5c4c3d;">${escapar(oQueTem)}</p>
          </td>
        </tr>

        <tr>
          <td style="padding:26px 32px 0 32px;">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
              <tr>
                <td align="center" bgcolor="#4b3424" style="background:#4b3424;border-radius:12px;">
                  <a href="${escapar(url)}" style="display:block;padding:15px 24px;font-size:13.5px;font-weight:600;letter-spacing:0.1em;text-transform:uppercase;color:#f5f2e9;text-decoration:none;">Entrar na minha área</a>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- Como se entra, em uma frase: é a dúvida de quem nunca viu um
             sistema sem senha e fica procurando onde cadastrar uma. -->
        <tr>
          <td style="padding:22px 32px 0 32px;">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" bgcolor="#f5f2e9" style="background:#f5f2e9;border:1px solid #e8e1d3;border-radius:14px;">
              <tr>
                <td style="padding:18px 20px;">
                  <p style="margin:0;font-size:10.5px;letter-spacing:0.16em;text-transform:uppercase;color:#af9b87;">Como entrar</p>
                  <p style="margin:9px 0 0 0;font-size:13.5px;line-height:1.6;color:#5c4c3d;">
                    Aqui não tem senha. Você digita <strong style="color:#2e231c;font-weight:600;">${escapar(email)}</strong>
                    na tela de entrada e recebe, na hora, um link de acesso e um código de seis dígitos.
                    Qualquer um dos dois abre a porta.
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <tr>
          <td align="center" style="padding:20px 32px 0 32px;text-align:center;">
            <p style="margin:0;font-size:11.5px;line-height:1.6;color:#af9b87;">Se o botão não abrir, copie e cole este endereço no navegador:</p>
            <p style="margin:6px 0 0 0;font-size:11.5px;line-height:1.5;word-break:break-all;">
              <a href="${escapar(url)}" style="color:#8a7b6c;text-decoration:underline;">${escapar(url)}</a>
            </p>
          </td>
        </tr>

        <tr>
          <td align="center" style="padding:22px 32px 30px 32px;text-align:center;">
            <p style="margin:0;border-top:1px solid #ede8dc;padding-top:18px;font-size:12px;line-height:1.6;color:#8a7b6c;">
              Não esperava este e-mail? Pode ignorar: sem o código que chega no seu e-mail, ninguém entra.
            </p>
          </td>
        </tr>
      </table>

      <p style="margin:18px 0 0 0;font-size:11px;letter-spacing:0.04em;color:#af9b87;">
        La Fortuna Academy · acesso restrito ao time e às mentoradas
      </p>
    </td>
  </tr>
</table>`;
}

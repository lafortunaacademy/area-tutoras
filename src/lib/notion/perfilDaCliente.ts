import 'server-only';
import sharp from 'sharp';
import { enviarArquivo, updatePage } from './client';
import { MENTORADA } from './config';

/**
 * O nome e o retrato da cliente, escritos no controle.
 *
 * A decisão veio da reunião de 22/12/2026: a cliente edita o próprio nome e a
 * própria foto na área, e a mudança vale no controle também, para não existirem
 * dois nomes da mesma pessoa. O motivo é prosaico e real: não há critério único
 * de nome e sobrenome no cadastro, e cada uma quer ser chamada de um jeito.
 *
 * `Cliente` é a propriedade de TÍTULO da base "Área clientes" — conferido pela
 * API. O retrato é o ícone da página, e ícone não é coluna: vai fora das
 * propriedades, como `file_upload`.
 */

/** Lado do quadrado que vai para o controle. Acima disso é peso sem ganho. */
const LADO = 400;

/** Troca o título da página da cliente no controle. */
export async function renomearCliente(mentoradaId: string, nome: string): Promise<void> {
  await updatePage(mentoradaId, {
    [MENTORADA.nome]: { title: [{ type: 'text', text: { content: nome } }] },
  });
}

/**
 * Troca o retrato da cliente: o ícone da página dela no controle.
 *
 * A foto é reduzida aqui, e não lá: o que ela manda do celular tem vários
 * megabytes, e o que a tela usa é um círculo de 32 px e um cartão de 300. O
 * recorte é quadrado e pelo topo, que é onde fica o rosto — o mesmo critério
 * das fotos das tutoras.
 */
export async function trocarRetratoDaCliente(mentoradaId: string, foto: Blob): Promise<void> {
  const original = Buffer.from(await foto.arrayBuffer());
  const quadrada = await sharp(original)
    .rotate()
    .resize(LADO, LADO, { fit: 'cover', position: 'top' })
    .webp({ quality: 82 })
    .toBuffer();

  const upload = await enviarArquivo(new Blob([new Uint8Array(quadrada)], { type: 'image/webp' }), 'retrato.webp');
  await updatePage(mentoradaId, {}, { icon: { type: 'file_upload', file_upload: { id: upload } } });
}

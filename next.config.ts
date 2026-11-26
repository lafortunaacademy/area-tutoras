import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /*
   * O selo do Next no canto da tela, em desenvolvimento.
   *
   * Ele fica por cima do rodapé da barra lateral, bem onde estão o nome de
   * quem entrou e o botão de tema, e aparece em qualquer print tirado da
   * máquina. Os erros de compilação continuam aparecendo normalmente: o que
   * sai é só o selo.
   */
  devIndicators: false,
};

export default nextConfig;

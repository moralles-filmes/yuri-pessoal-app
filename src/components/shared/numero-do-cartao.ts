/**
 * O número do `Indicador` e do `StatCard` segue a largura da COLUNA DE TEXTO do cartão, nunca a
 * viewport — um cartão de 4 colunas num monitor largo tem a mesma coluna estreita de um celular.
 * Zero imports: este módulo é lido por duas peças Server Component e pelo teste.
 *
 * Dois mecanismos, e um não dispensa o outro:
 *  1. DEGRAUS (`--degrau`): a coluna é um contêiner (`@container/numero`); o tamanho sobe quando
 *     ela cresce. Cada limite é o menor múltiplo de ¼ rem em que o valor TÍPICO, 4 dígitos com
 *     sinal (todos "8", 6,3375em), cabe naquele tamanho — SEM folga: calibrar pelo pior caso
 *     (6 dígitos, com folga) encolhia os valores reais de colunas de 138 e 170 px sem necessidade.
 *  2. TETO POR VALOR: numa coluna de 86 px (os três indicadores secundários no celular) nem o
 *     piso cabe 8 dígitos. Para texto sem espaço comum, `font-size` vira
 *     `min(var(--degrau), 100cqi / --numero-em)` — o tamanho em que ESTE valor, medido, cabe na
 *     coluna. Dinheiro nunca é truncado, nem ganha reticências, nem quebra no meio.
 *
 * ⚠️ O Tailwind só enxerga classes escritas por inteiro: as escadas são literais, não montadas.
 *
 * Medição de 2026-12-10 (Chrome no Windows, Inter 600, `tabular-nums`, tracking −0,025em, o mais
 * largo dos dois componentes). `FOLGA` cobre a fonte da Apple, que não se mede no Windows.
 */

/**
 * Margem sobre a largura medida (fonte de outra plataforma, arredondamento de subpixel). Vale só
 * no teto por valor, que é a garantia de que nada é cortado; a escada de degraus não a usa.
 */
export const FOLGA = 1.08;

/** Vai na coluna do número: `container-type: inline-size`, nomeado para não colidir com o do cartão. */
export const COLUNA_DO_NUMERO = "@container/numero";

/** Piso 1rem; degraus a 7,25 · 8 · 9,75 · 11,25rem de coluna; topo 1,75rem. */
export const TAMANHO_DO_NUMERO_DO_INDICADOR =
  "[--degrau:1rem] @min-[7.25rem]/numero:[--degrau:1.125rem] @min-[8rem]/numero:[--degrau:1.25rem] @min-[9.75rem]/numero:[--degrau:1.5rem] @min-[11.25rem]/numero:[--degrau:1.75rem]";

/** A mesma escada, que para em 1,5rem. */
export const TAMANHO_DO_NUMERO_DO_STATCARD =
  "[--degrau:1rem] @min-[7.25rem]/numero:[--degrau:1.125rem] @min-[8rem]/numero:[--degrau:1.25rem] @min-[9.75rem]/numero:[--degrau:1.5rem]";

export const FONTE_DO_NUMERO = "[font-size:var(--degrau)]";

/** `100cqi` resolve contra a coluna `@container/numero`; `--numero-em` vem do `style` do número. */
export const FONTE_DO_NUMERO_COM_TETO =
  "[font-size:min(var(--degrau),calc(100cqi/var(--numero-em)))]";

/**
 * Verdadeiro quando o texto não tem espaço comum (U+0020): dinheiro do `Intl` usa espaço
 * inseparável, e contagem e data também não têm espaço — então não há onde quebrar, e o valor
 * precisa caber inteiro numa linha. Texto com espaço (nome, "1h 30min") quebra nos espaços.
 */
export function valorSemQuebra(valor: string): boolean {
  return !valor.includes(" ");
}

/** Largura, em `em`, de cada caractere em Inter 600 `tabular-nums` (medida em 2026-12-10). */
const LARGURA_EM: Readonly<Record<string, number>> = {
  "0": 0.647,
  "1": 0.647,
  "2": 0.647,
  "3": 0.647,
  "4": 0.647,
  "5": 0.647,
  "6": 0.647,
  "7": 0.647,
  "8": 0.647,
  "9": 0.647,
  "-": 0.647,
  R: 0.6523,
  $: 0.6504,
  U: 0.7358,
  ".": 0.2686,
  ",": 0.2686,
  " ": 0.2686,
  " ": 0.2686,
  "/": 0.3789,
  "%": 1.0044,
  "•": 0.5034,
};

/** Caractere fora da tabela: largo de propósito — erra para um tamanho menor, nunca para estourar. */
const LARGURA_EM_DESCONHECIDO = 0.75;

/** O tracking mais largo dos dois componentes (`tracking-tight`), descontado por caractere. */
const TRACKING_EM = 0.025;

/** Largura estimada do texto, em `em` do próprio tamanho da fonte. Pura. */
export function larguraEmDoValor(texto: string): number {
  let soma = 0;
  for (const caractere of texto) {
    soma += (LARGURA_EM[caractere] ?? LARGURA_EM_DESCONHECIDO) - TRACKING_EM;
  }
  return soma;
}

/** Texto vazio não tem largura: dividir por ela invalidaria o `font-size`. */
const temTeto = (valor: string) => valor.length > 0 && valorSemQuebra(valor);

/** Classe de `font-size`: com teto para texto sem espaço, só o degrau para o resto. */
export function fonteDoNumero(valor: string): string {
  return temTeto(valor) ? FONTE_DO_NUMERO_COM_TETO : FONTE_DO_NUMERO;
}

/** `style` do número: `--numero-em` só existe quando há teto. */
export function estiloDoNumero(valor: string): { "--numero-em": number } | undefined {
  return temTeto(valor) ? { "--numero-em": larguraEmDoValor(valor) * FOLGA } : undefined;
}

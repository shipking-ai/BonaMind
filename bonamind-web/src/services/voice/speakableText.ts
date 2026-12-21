/**
 * speakableText — turns card and chat text into plain words for a voice.
 *
 * The AI voice is a language model: handed symbols it makes speech up. Given
 * "**Closure**" it said "Okay, and that was comfortable recording this one",
 * and it read "[2, 4, 6]" as "for sect". The same cards written as words are
 * read correctly, and device voices no longer say "asterisk asterisk".
 *
 * Order matters: markup comes off first, then maths and code operators become
 * words, then whatever symbols are left are dropped.
 */

const SUBSCRIPTS = '₀₁₂₃₄₅₆₇₈₉';
const SUPERSCRIPTS = '⁰¹²³⁴⁵⁶⁷⁸⁹';

const LATEX_WORDS: Record<string, string> = {
  times: 'times', cdot: 'times', div: 'divided by', pm: 'plus or minus',
  le: 'is less than or equal to', leq: 'is less than or equal to',
  ge: 'is greater than or equal to', geq: 'is greater than or equal to',
  ne: 'does not equal', neq: 'does not equal', approx: 'is about',
  to: 'to', rightarrow: 'to', infty: 'infinity', int: 'integral of',
  sum: 'sum of', left: '', right: '', quad: '',
};

function latexToWords(tex: string): string {
  return tex
    .replace(/\\(?:text|mathrm|mathbf|mathit)\{([^{}]*)\}/g, ' $1 ')
    .replace(/\\[dt]?frac\{([^{}]*)\}\{([^{}]*)\}/g, ' $1 over $2 ')
    .replace(/\\sqrt\{([^{}]*)\}/g, ' square root of $1 ')
    .replace(/\\([a-zA-Z]+)/g, (_, name: string) => ` ${LATEX_WORDS[name] ?? name} `)
    .replace(/\\[,;:!\s]/g, ' ')
    .replace(/_\{?([^{}\s]+)\}?/g, ' $1');
}

function power(exponent: string): string {
  if (exponent === '2') return ' squared ';
  if (exponent === '3') return ' cubed ';
  return ` to the power of ${exponent} `;
}

function stripMarkup(text: string): string {
  return text
    .replace(/```\w*\n?([\s\S]*?)```/g, '\n$1\n')
    .replace(/!?\[([^\]]+)\]\((?:https?:|mailto:|\/|#)[^)]*\)/g, '$1')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    // Formatting tags only: on a web-development card, <div> is the content.
    .replace(/<br\s*\/?>|<\/p>/gi, '\n')
    .replace(/<\/?(?:sub|sup)>/gi, ' ')
    .replace(/<\/?(?:b|i|u|p|em|strong|span)(?:\s[^>]*)?>/gi, '')
    .replace(/^\s*(?:#{1,6}|>|[-*+•])\s+/gm, '')
    .replace(/\*\*(?=\S)([\s\S]+?)\*\*/g, '$1')
    .replace(/~~([\s\S]+?)~~/g, '$1')
    .replace(/(^|[^\w)*])\*(?=[^\s*])([^*\n]*[^\s*])\*(?!\w)/gm, '$1$2')
    .replace(/`/g, '');
}

function symbolsToWords(text: string): string {
  return text
    .replace(/_{2,}/g, ' blank ')
    .replace(/[₀-₉]+/g, (run) => ` ${[...run].map((c) => SUBSCRIPTS.indexOf(c)).join('')} `)
    .replace(/[⁰¹²³⁴-⁹]+/g, (run) => power([...run].map((c) => SUPERSCRIPTS.indexOf(c)).join('')))
    .replace(/\^\{([^{}]+)\}|\^(-?\w+)/g, (_, braced?: string, bare?: string) => power((braced ?? bare ?? '').trim()))
    .replace(/([\w)])\s*\*\*\s*(?=[\w(])/g, '$1 to the power of ')
    .replace(/\*{2,}/g, ' ')
    // Code: longest operators first.
    .replace(/!==/g, ' does not strictly equal ')
    .replace(/===/g, ' strictly equals ')
    .replace(/=>/g, ' arrow ')
    .replace(/!=|≠/g, ' does not equal ')
    .replace(/<=|≤/g, ' is less than or equal to ')
    .replace(/>=|≥/g, ' is greater than or equal to ')
    .replace(/&&/g, ' and ')
    .replace(/\|\|/g, ' or ')
    .replace(/<?(?:-{1,2}>|[→⟶⇒])/g, ' to ')
    .replace(/\+\+/g, ' plus plus ')
    .replace(/==?/g, ' equals ')
    // <div> and </div> are names; a lone < or > is a comparison.
    .replace(/<\/?([a-zA-Z][\w-]*)[^<>]*>/g, ' $1 ')
    .replace(/</g, ' is less than ')
    .replace(/>/g, ' is greater than ')
    .replace(/[×*]/g, ' times ')
    .replace(/÷/g, ' divided by ')
    .replace(/±/g, ' plus or minus ')
    .replace(/≈/g, ' is about ')
    .replace(/\+/g, ' plus ')
    .replace(/&/g, ' and ')
    .replace(/\bC#/g, 'C sharp')
    .replace(/°\s?([CF])\b/g, ' degrees $1')
    .replace(/°/g, ' degrees ')
    .replace(/(\d)\s*%/g, '$1 percent')
    .replace(/(\d)\s*[–-]\s*(?=\d)/g, (m, d: string) => (/\s/.test(m) ? `${d} minus ` : `${d} to `))
    // console.log, [1, 2].map — but not "e.g." or the end of a sentence.
    .replace(/([a-zA-Z_$]{2}|[\])])\.(?=[a-zA-Z_$]{2})/g, (_, before: string) => `${before} dot `)
    .replace(/(^|\s)\.(?=[a-zA-Z])/g, '$1dot ');
}

export function speakableText(text: string): string {
  const withoutMath = text.replace(/\$\$([\s\S]+?)\$\$|\$([^$\n]+)\$/g, (match, block?: string, inline?: string) => {
    const tex = block ?? inline ?? '';
    // "$5 or $10" is money, not a formula.
    return block !== undefined || /[\\^_=]/.test(tex) ? ` ${latexToWords(tex)} ` : match;
  });

  return symbolsToWords(stripMarkup(withoutMath))
    .replace(/\s*\n\s*/g, '\n')
    .trim()
    // A line break is a pause; add one unless the line already ends in one.
    .replace(/([.!?,;:])\n/g, '$1 ')
    .replace(/\n/g, '. ')
    .replace(/\(\s*\)/g, ' ')
    .replace(/[[{]/g, ' ')
    .replace(/[()\]}|–—;]/g, ', ')
    .replace(/["“”`~#\\^_*<>=]/g, ' ')
    // Quote marks, keeping the apostrophes inside words.
    .replace(/(^|[^\p{L}\p{N}])['‘’]+|['‘’]+(?![\p{L}\p{N}])/gu, '$1 ')
    .replace(/\p{Extended_Pictographic}|\p{Emoji_Modifier}|\u200d|\ufe0f/gu, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,!?:])/g, '$1')
    .replace(/,(?:\s*,)+/g, ',')
    .replace(/,\s*([.!?:])/g, '$1')
    .replace(/([.!?:]),/g, '$1')
    .replace(/^[\s,:]+|[\s,]+$/g, '');
}

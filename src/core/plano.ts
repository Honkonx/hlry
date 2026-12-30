/** Para enseñar texto ajeno: sin saltos, códigos de terminal ni marcas que le dan la vuelta. */
export const plano = (s: string): string => s.replace(/[\x00-\x1f\x7f-\x9f\u200e\u200f\u2028-\u202e\u2066-\u2069]+/g, ' ')

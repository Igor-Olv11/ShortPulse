import UAParser from 'ua-parser-js';

export interface ParsedUserAgent {
  dispositivo: string;
  navegador: string;
}

export function parseUserAgent(userAgentHeader?: string): ParsedUserAgent {
  if (!userAgentHeader || userAgentHeader.trim().length === 0) {
    return { dispositivo: 'Desconhecido', navegador: 'Desconhecido' };
  }

  const parser = new UAParser(userAgentHeader);
  const device = parser.getDevice();
  const browser = parser.getBrowser();

  let dispositivo = 'Desktop';
  if (device.type === 'mobile') {
    dispositivo = 'Mobile';
  } else if (device.type === 'tablet') {
    dispositivo = 'Tablet';
  } else if (device.type) {
    dispositivo = device.type;
  } else if (/bot|crawler|spider|curl|wget|postman|insomnia|k6/i.test(userAgentHeader)) {
    dispositivo = 'Bot/CLI';
  }

  const navegador = browser.name || 'Outro';
  return { dispositivo, navegador };
}

export function extractRefererHost(refererHeader?: string): string {
  if (!refererHeader || refererHeader.trim().length === 0) {
    return 'Direto';
  }

  try {
    const parsed = new URL(refererHeader);
    return parsed.hostname.slice(0, 250) || 'Direto';
  } catch {
    return refererHeader.slice(0, 250);
  }
}

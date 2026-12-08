import { AnalyticsRepository } from '../analytics/analytics.repository';
import { hashIp, lookupCountry } from '../../shared/geoip/geoip';
import { extractRefererHost, parseUserAgent } from '../../shared/geoip/userAgent';

export interface QueuedClickEvent {
  linkId: number;
  ip: string;
  userAgent?: string;
  referer?: string;
  ocorridoEm: Date;
}

export class ClickQueue {
  private readonly pending = new Set<Promise<void>>();

  constructor(
    private readonly analyticsRepo: AnalyticsRepository,
    private readonly ipHashSalt: string,
    private readonly onError?: (err: unknown) => void
  ) {}

  enqueue(event: QueuedClickEvent): void {
    const task = new Promise<void>((resolve) => {
      setImmediate(async () => {
        try {
          const ipHash = hashIp(event.ip, this.ipHashSalt);
          const pais = lookupCountry(event.ip);
          const { dispositivo, navegador } = parseUserAgent(event.userAgent);
          const referer = extractRefererHost(event.referer);

          await this.analyticsRepo.recordClick({
            linkId: event.linkId,
            ocorridoEm: event.ocorridoEm,
            ipHash,
            pais,
            dispositivo,
            navegador,
            referer
          });
        } catch (err) {
          if (this.onError) {
            this.onError(err);
          }
        } finally {
          resolve();
        }
      });
    });

    this.pending.add(task);
    task.finally(() => {
      this.pending.delete(task);
    });
  }

  async flush(): Promise<void> {
    while (this.pending.size > 0) {
      await Promise.all(Array.from(this.pending));
    }
  }
}

import autocannon from 'autocannon';

async function runBenchmark(url, title) {
  console.log(`\n=== ${title} ===`);
  const result = await autocannon({
    url,
    connections: 50,
    duration: 5
  });

  console.log(`Requisições/seg (média): ${result.requests.average.toFixed(0)} req/s`);
  console.log(`Latência p50: ${result.latency.p50} ms | p99: ${result.latency.p99} ms`);
  console.log(`Total 3xx/2xx: ${result['3xx'] + result['2xx']} | Erros: ${result.errors}`);
  return result;
}

async function main() {
  if (process.env.TARGET_URL) {
    await runBenchmark(process.env.TARGET_URL, `Benchmark em ${process.env.TARGET_URL}`);
    return;
  }

  // Carrega buildApp compilado ou via tsx se disponível
  const { buildApp } = await import('../dist/app.js');

  async function measureWithCache(cacheEnabled) {
    const ctx = await buildApp({
      config: {
        DATABASE_URL: '',
        REDIS_URL: '',
        CACHE_ENABLED: cacheEnabled,
        SEED_DEMO: true,
        APP_BASE_URL: 'http://127.0.0.1:0'
      },
      runSeed: true,
      logger: false
    });

    const address = await ctx.app.listen({ port: 0, host: '127.0.0.1' });
    const url = `${address}/gh-port`;

    // Aquecimento para popular cache quando habilitado
    if (cacheEnabled) {
      await fetch(url, { redirect: 'manual' });
    }

    const res = await runBenchmark(
      url,
      cacheEnabled ? 'Redirect COM Cache habilitado' : 'Redirect SEM Cache (consulta ao banco)'
    );

    await ctx.app.close();
    return res;
  }

  const withoutCache = await measureWithCache(false);
  const withCache = await measureWithCache(true);

  const speedup = (withCache.requests.average / withoutCache.requests.average).toFixed(2);
  console.log(`\nResumo: Ganho com cache = ${speedup}x mais requisições/segundo.`);
}

main().catch((err) => {
  console.error('Erro no benchmark:', err);
  process.exit(1);
});

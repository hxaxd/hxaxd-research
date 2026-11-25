export async function register() {
  if (
    process.env.NEXT_RUNTIME === 'nodejs' &&
    process.env.NEXT_PHASE !== 'phase-production-build'
  ) {
    const { readAppConfig } = await import('@/app/config.mjs');
    const { configurePiEnvironment } = await import('@/app/models/pi-environment.mjs');
    configurePiEnvironment(readAppConfig().piDir);
    const { getAppRuntime } = await import('@/app/runtime');
    getAppRuntime();
  }
}

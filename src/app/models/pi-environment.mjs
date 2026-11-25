// Pi reads environment variables when its SDK loads.
export function configurePiEnvironment(piDir) {
  for (const name of Object.keys(process.env)) {
    if (name.toUpperCase().startsWith('PI_')) delete process.env[name];
  }
  process.env.PI_CODING_AGENT_DIR = piDir;
}

import { writeFileSync } from 'node:fs';

export default class EnvAuditReporter {
  onTestRunEnd(modules) {
    const files = modules.map((m) => ({
      file: m.moduleId,
      env: m.project.config.environment,
      ok: m.ok(),
      setupMs: m.diagnostic().environmentSetupDuration,
      error: m.errors()[0]?.message,
      tests: [...m.children.allTests()].map((t) => ({ name: t.fullName, state: t.result().state, error: t.result().errors?.[0]?.message })),
    }));
    writeFileSync(process.env.VITEST_ENV_AUDIT_OUT, JSON.stringify(files));
  }
}

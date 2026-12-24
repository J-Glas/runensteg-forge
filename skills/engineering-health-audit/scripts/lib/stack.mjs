// Phase 1 (Discovery): detect stack from files and manifests. Evidence only.
import { join, basename } from 'node:path';
import { readdirSync } from 'node:fs';
import { isFile, isDir, readJson, readTextFile, walk } from './util.mjs';

const MANIFESTS = {
  'package.json': 'node',
  'pnpm-lock.yaml': 'node',
  'package-lock.json': 'node',
  'yarn.lock': 'node',
  'tsconfig.json': 'typescript',
  'pyproject.toml': 'python',
  'requirements.txt': 'python',
  'setup.py': 'python',
  'Pipfile': 'python',
  'poetry.lock': 'python',
  'Cargo.toml': 'rust',
  'go.mod': 'go',
  'pom.xml': 'java',
  'build.gradle': 'java',
  'build.gradle.kts': 'kotlin',
  'composer.json': 'php',
  'Gemfile': 'ruby',
  'CMakeLists.txt': 'cpp',
  'Makefile': 'make',
};

const LANG_BY_EXT = {
  '.ts': 'TypeScript', '.tsx': 'TypeScript', '.js': 'JavaScript', '.jsx': 'JavaScript',
  '.mjs': 'JavaScript', '.cjs': 'JavaScript', '.py': 'Python', '.rs': 'Rust', '.go': 'Go',
  '.java': 'Java', '.kt': 'Kotlin', '.cs': 'C#', '.rb': 'Ruby', '.php': 'PHP',
  '.c': 'C', '.h': 'C', '.cpp': 'C++', '.cc': 'C++', '.hpp': 'C++', '.swift': 'Swift',
  '.sh': 'Shell', '.ps1': 'PowerShell', '.sql': 'SQL', '.sh2': 'Shell',
};

const IGNORE = new Set([
  'node_modules', '.git', 'dist', 'build', 'out', 'coverage', '.next', '.nuxt',
  'target', 'vendor', '.venv', 'venv', '__pycache__', '.pytest_cache', '.turbo',
  '.agents', 'bin', 'obj', '.gradle', '.idea', '.vscode-test', 'tmp', '.cache',
]);

// A directory listing that never throws: an unreadable workspace folder must not abort
// stack detection.
function readdirSafe(dir) {
  try {
    return readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
  } catch {
    return [];
  }
}

export function detectStack(projectDir) {
  const stack = {
    dir: projectDir,
    name: basename(projectDir),
    ecosystems: [],
    languages: {},
    manifests: [],
    packageManagers: [],
    buildSystems: [],
    testFrameworks: [],
    databases: [],
    aiIntegrations: [],
    mcpServers: [],
    deployment: [],
    ci: [],
    containers: false,
    securityControls: [],
    commands: {},
    notes: [],
  };

  for (const [file, eco] of Object.entries(MANIFESTS)) {
    if (isFile(join(projectDir, file))) {
      stack.manifests.push(file);
      if (!stack.ecosystems.includes(eco)) stack.ecosystems.push(eco);
    }
  }

  // package manager evidence
  for (const [lock, pm] of [['pnpm-lock.yaml', 'pnpm'], ['package-lock.json', 'npm'], ['yarn.lock', 'yarn'], ['bun.lockb', 'bun']]) {
    if (isFile(join(projectDir, lock))) stack.packageManagers.push(pm);
  }
  if (isFile(join(projectDir, 'pyproject.toml'))) stack.packageManagers.push('pip/uv');
  if (isFile(join(projectDir, 'poetry.lock'))) stack.packageManagers.push('poetry');
  if (isFile(join(projectDir, 'Cargo.toml'))) stack.packageManagers.push('cargo');
  if (isFile(join(projectDir, 'go.mod'))) stack.packageManagers.push('go modules');

  // language census over source files (bounded)
  const files = walk(projectDir, { ignore: [...IGNORE], maxFiles: 8000, maxDepth: 10 });
  const counts = {};
  for (const rel of files) {
    const ext = rel.slice(rel.lastIndexOf('.'));
    const lang = LANG_BY_EXT[ext];
    if (lang) counts[lang] = (counts[lang] ?? 0) + 1;
  }
  stack.languages = counts;
  const ranked = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  stack.primaryLanguage = ranked.length ? ranked[0][0] : 'unknown';

  // node specifics
  const pkg = readJson(join(projectDir, 'package.json'));
  // Workspace members: a monorepo declares its dependencies in the member manifests and
  // reaches sibling packages by name. Reading only the root manifest produced a flood of
  // false "undeclared import" findings on every real monorepo, so collect both.
  const workspacePackages = [];
  const workspaceDependencies = {};
  for (const group of ['packages', 'apps', 'libs', 'modules', 'services', 'plugins']) {
    const dir = join(projectDir, group);
    if (!isDir(dir)) continue;
    for (const name of readdirSafe(dir).slice(0, 200)) {
      const memberPkg = readJson(join(dir, name, 'package.json'));
      if (!memberPkg) continue;
      if (memberPkg.name) workspacePackages.push(memberPkg.name);
      Object.assign(workspaceDependencies, memberPkg.dependencies ?? {}, memberPkg.devDependencies ?? {});
    }
  }
  stack.workspacePackages = workspacePackages;
  stack.workspaceDependencies = workspaceDependencies;
  if (pkg) {
    const deps = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
    stack.manifestDependencies = deps;
    stack.manifestDevDependencies = pkg.devDependencies ?? {};
    if (pkg.scripts) {
      stack.commands = { ...pkg.scripts };
      if (pkg.scripts.build) stack.buildSystems.push('package.json build script');
      if (pkg.scripts.test) stack.testFrameworks.push('package.json test script');
    }
    const has = (n) => Object.prototype.hasOwnProperty.call(deps, n);
    for (const [dep, label] of [
      ['vitest', 'Vitest'], ['jest', 'Jest'], ['mocha', 'Mocha'], ['playwright', 'Playwright'],
      ['@playwright/test', 'Playwright'], ['cypress', 'Cypress'], ['ava', 'AVA'],
    ]) if (has(dep)) stack.testFrameworks.push(label);
    for (const [dep, label] of [
      ['react', 'React'], ['next', 'Next.js'], ['vue', 'Vue'], ['svelte', 'Svelte'],
      ['express', 'Express'], ['fastify', 'Fastify'], ['koa', 'Koa'], ['hono', 'Hono'],
      ['electron', 'Electron'], ['react-native', 'React Native'],
    ]) if (has(dep)) stack.frameworks = [...(stack.frameworks ?? []), label];
    for (const [dep, label] of [
      ['openai', 'OpenAI SDK'], ['@anthropic-ai/sdk', 'Anthropic SDK'],
      ['@modelcontextprotocol/sdk', 'MCP SDK'], ['langchain', 'LangChain'],
      ['ai', 'Vercel AI SDK'], ['@mistralai/mistralai', 'Mistral SDK'],
    ]) if (has(dep)) stack.aiIntegrations.push(label);
    stack.frameworks = [...new Set(stack.frameworks ?? [])];
  }

  // python specifics
  for (const f of ['pyproject.toml', 'requirements.txt', 'setup.py']) {
    const txt = readTextFile(join(projectDir, f));
    if (!txt) continue;
    const lower = txt.toLowerCase();
    for (const [needle, label] of [
      ['django', 'Django'], ['flask', 'Flask'], ['fastapi', 'FastAPI'],
      ['pytest', 'pytest'], ['sqlalchemy', 'SQLAlchemy'], ['anthropic', 'Anthropic SDK'],
      ['openai', 'OpenAI SDK'], ['mcp', 'MCP SDK'], ['ruff', 'Ruff'], ['mypy', 'mypy'],
    ]) if (lower.includes(needle)) {
      if (['pytest'].includes(label) || ['Ruff', 'mypy'].includes(label)) stack.testFrameworks.push(label);
      else stack.frameworks = [...new Set([...(stack.frameworks ?? []), label])];
    }
  }

  // databases / infra by evidence
  const dbEvidence = [
    ['prisma/schema.prisma', 'Prisma'], ['drizzle.config.ts', 'Drizzle'],
    ['knexfile.js', 'Knex'], ['alembic.ini', 'Alembic'], ['migrations', 'SQL migrations'],
    ['docker-compose.yml', 'docker-compose'], ['compose.yaml', 'docker-compose'],
  ];
  for (const [f, label] of dbEvidence) {
    if (isFile(join(projectDir, f)) || isDir(join(projectDir, f))) {
      if (label === 'docker-compose') stack.containers = true;
      else stack.databases.push(label);
    }
  }
  for (const f of ['Dockerfile', '.dockerignore']) if (isFile(join(projectDir, f))) stack.containers = true;

  // CI
  for (const f of ['.github/workflows', '.gitlab-ci.yml', 'azure-pipelines.yml', '.circleci/config.yml', 'Jenkinsfile']) {
    const p = join(projectDir, f);
    if (isFile(p) || isDir(p)) stack.ci.push(f);
  }

  // manifests for app surfaces
  for (const f of ['manifest.json', 'electron-builder.json', 'app.json', 'tauri.conf.json', 'Cargo.toml']) {
    if (isFile(join(projectDir, f))) stack.deployment.push(f);
  }
  const manifestJson = readJson(join(projectDir, 'manifest.json'));
  if (manifestJson?.manifest_version) stack.deployment.push(`browser-extension mv${manifestJson.manifest_version}`);

  // MCP servers declared in-repo
  for (const f of ['.mcp.json', 'mcp.json', 'mcp.config.json']) {
    const cfg = readJson(join(projectDir, f));
    if (cfg?.mcpServers) stack.mcpServers.push(...Object.keys(cfg.mcpServers).map((s) => `${s} (${f})`));
  }

  // Existing security controls (evidence, not assumptions)
  for (const [f, label] of [
    ['.gitleaks.toml', 'gitleaks config'], ['.semgrep.yml', 'semgrep config'],
    ['.github/dependabot.yml', 'Dependabot'], ['CODEOWNERS', 'CODEOWNERS'],
    ['SECURITY.md', 'SECURITY.md'], ['renovate.json', 'Renovate'],
  ]) if (isFile(join(projectDir, f)) || isFile(join(projectDir, '.github', f))) stack.securityControls.push(label);

  // project instructions
  for (const f of ['AGENTS.md', 'CLAUDE.md', 'RULES.md', '.agents', '.vibe', '.cursorrules']) {
    if (isFile(join(projectDir, f)) || isDir(join(projectDir, f))) stack.notes.push(`project instructions: ${f}`);
  }

  // git facts
  const gitHead = readTextFile(join(projectDir, '.git', 'HEAD'))?.trim() ?? null;
  stack.isGit = gitHead !== null || isFile(join(projectDir, '.git'));
  stack.gitHead = gitHead;

  return stack;
}

export function defaultCommands(stack) {
  const c = stack.commands ?? {};
  const pm = stack.packageManagers[0] ?? 'npm';
  const out = {};
  if (stack.ecosystems.includes('node')) {
    const exec = pm === 'pnpm' ? 'pnpm' : pm === 'yarn' ? 'yarn' : 'npm';
    if (c.build) out.build = [exec, 'run', 'build'];
    if (c.test) out.test = [exec, 'run', 'test'];
    if (c.lint) out.lint = [exec, 'run', 'lint'];
    if (c.typecheck) out.typecheck = [exec, 'run', 'typecheck'];
    else if (isFile(join(stack.dir, 'tsconfig.json'))) out.typecheck = [exec, 'exec', 'tsc', '--noEmit'];
  }
  if (stack.ecosystems.includes('python')) {
    if (isDir(join(stack.dir, 'tests')) || isFile(join(stack.dir, 'pytest.ini'))) out.test = ['python', '-m', 'pytest', '-q'];
  }
  if (stack.ecosystems.includes('rust')) {
    out.build = ['cargo', 'build', '--quiet'];
    out.test = ['cargo', 'test', '--quiet'];
  }
  if (stack.ecosystems.includes('go')) {
    out.build = ['go', 'build', './...'];
    out.test = ['go', 'test', './...'];
  }
  return out;
}

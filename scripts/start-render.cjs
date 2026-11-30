const { spawn } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const port = process.env.PORT || '10000';
const children = [];

function launch(label, command, args, cwd, env = process.env) {
  const child = spawn(command, args, { cwd, env, stdio: 'inherit' });
  child.on('error', (error) => {
    console.error(`[${label}] No se pudo iniciar: ${error.message}`);
    shutdown(1);
  });
  child.on('exit', (code, signal) => {
    if (!stopping) {
      console.error(`[${label}] terminó (code=${code}, signal=${signal})`);
      shutdown(code || 1);
    }
  });
  children.push(child);
  return child;
}

let stopping = false;
function shutdown(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (child.exitCode === null) child.kill('SIGTERM');
  }
  setTimeout(() => process.exit(code), 800);
}

process.on('SIGTERM', () => shutdown());
process.on('SIGINT', () => shutdown());

launch(
  'api',
  process.execPath,
  [path.join(root, 'backend', 'dist', 'main.js')],
  path.join(root, 'backend'),
  { ...process.env, PORT: '3001' },
);

launch(
  'frontend',
  process.execPath,
  [path.join(root, 'frontend', 'node_modules', 'next', 'dist', 'bin', 'next'), 'start', '-p', port],
  path.join(root, 'frontend'),
);

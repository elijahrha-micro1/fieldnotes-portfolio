import { spawn } from 'node:child_process';
const processes = [
  spawn(process.execPath, ['--watch', 'server/index.mjs'], { stdio: 'inherit', env: { ...process.env, PORT: '3001', NODE_ENV: 'development' } }),
  spawn(process.execPath, ['node_modules/vite/bin/vite.js'], { stdio: 'inherit' }),
];
const close = () => processes.forEach(child => child.kill('SIGTERM'));
process.on('SIGINT', close);
process.on('SIGTERM', close);
for (const child of processes) child.on('exit', code => { if (code && code !== 0) { close(); process.exitCode = code; } });

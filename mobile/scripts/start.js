// npm run start:admin  →  Expo Go with the admin app (works on Windows too)
const { spawn } = require('node:child_process');
const variant = process.argv[2] || 'member';
const args = ['expo', 'start', ...process.argv.slice(3)];
spawn('npx', args, { stdio: 'inherit', shell: true, env: { ...process.env, APP_VARIANT: variant } }).on('exit', (c) => process.exit(c ?? 0));

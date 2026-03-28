import express from 'express';
import { spawn } from 'child_process';
import net from 'net';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = 4756;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Serve Guitar Tab Builder (static SPA) through the dashboard
app.use('/open/guitar-tab-builder', express.static('C:/Projects/Guitar-Tab-Builder'));

// Serve Agentlog (static SPA) through the dashboard
app.use('/open/agentlog', express.static('C:/Projects/agentlog'));

const PROJECTS = [
  {
    id: 'auto-repairs',
    name: 'Auto Repairs',
    description: 'Vehicle repair tracker for managing jobs with itemized parts and labor costs.',
    type: 'Full-Stack',
    tags: ['Node.js', 'Express', 'Vanilla JS'],
    dir: 'C:/Projects/Auto-Repairs',
    cmd: ['npm', 'run', 'server'],
    port: 3002,
    url: 'http://localhost:3002',
    color: '#f39c12',
    icon: '🔧',
  },
  {
    id: 'family-calendar',
    name: 'Family Calendar',
    description: 'Multi-user calendar with role-based access, emoji support, and ICS/CSV import.',
    type: 'Full-Stack',
    tags: ['Node.js', 'Express', 'PostgreSQL', 'Sessions'],
    dir: 'C:/Projects/Family-Calendar',
    cmd: ['npm', 'start'],
    port: 3010,
    url: 'http://localhost:3010',
    color: '#3498db',
    icon: '📅',
  },
  {
    id: 'finance-view',
    name: 'Finance View',
    description: 'Personal finance tracker with monthly charts and automatic transaction categorization.',
    type: 'Full-Stack Monorepo',
    tags: ['Node.js', 'Express', 'React', 'Recharts'],
    dir: 'C:/Projects/Finance-View',
    cmd: ['npm', 'start'],
    port: 3031,       // frontend; backend on :3030
    checkPort: 3030,  // status check hits the backend
    url: 'http://localhost:3031',
    color: '#2ecc71',
    icon: '💰',
    syncApi: 'http://localhost:3030/api/sync',
  },
  {
    id: 'guitar-tab-builder',
    name: 'Guitar Tab Builder',
    description: 'Browser-based guitar tab editor — a single self-contained HTML file.',
    type: 'Static SPA',
    tags: ['Vanilla JS', 'HTML5', 'CSS3'],
    dir: null,
    cmd: null,
    port: null,
    url: '/open/guitar-tab-builder/',
    color: '#9b59b6',
    icon: '🎸',
  },
  {
    id: 'agentlog',
    name: 'Agentlog',
    description: 'AI usage tracker for logging and reviewing agent activity.',
    type: 'Static SPA',
    tags: ['Vanilla JS', 'HTML5', 'CSS3'],
    dir: null,
    cmd: null,
    port: null,
    url: '/open/agentlog/',
    color: '#f0a500',
    icon: '🤖',
  },
  {
    id: 'jira-view',
    name: 'Jira View',
    description: 'Dashboard for importing and browsing Jira XML backup exports with streaming SAX parsing.',
    type: 'Full-Stack',
    tags: ['Node.js', 'Express', 'SAX Parser', 'Vanilla JS'],
    dir: 'C:/Projects/Jira-View',
    cmd: ['npm', 'start'],
    port: 3040,
    url: 'http://localhost:3040',
    color: '#e74c3c',
    icon: '📋',
  },
  {
    id: 'kanban',
    name: 'Kanban Board',
    description: 'Project management kanban board with React frontend, Express backend, and markdown support.',
    type: 'Full-Stack Monorepo',
    tags: ['Node.js', 'Express', 'React', 'Vite'],
    dir: 'C:/Projects/kanban',
    cmd: ['npm', 'run', 'dev'],
    port: 5173,       // Vite frontend; backend on :3001
    url: 'http://localhost:5173',
    color: '#1abc9c',
    icon: '📌',
  },
];

/** Map of project id → spawned child process */
const processes = new Map();

function checkPort(port) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ port, host: 'localhost' });
    socket.setTimeout(600);
    socket.on('connect', () => { socket.destroy(); resolve(true); });
    socket.on('error', () => resolve(false));
    socket.on('timeout', () => { socket.destroy(); resolve(false); });
  });
}

// ── API ──────────────────────────────────────────────────────────────────────

app.get('/api/projects', (_req, res) => {
  const list = PROJECTS.map(({ id, name, description, type, tags, port, url, color, icon, cmd, syncApi }) => ({
    id, name, description, type, tags, port, url, color, icon, syncApi: syncApi || null,
    hasServer: !!cmd,
    managed: processes.has(id),
  }));
  res.json(list);
});

app.get('/api/projects/:id/status', async (req, res) => {
  const project = PROJECTS.find(p => p.id === req.params.id);
  if (!project) return res.status(404).json({ error: 'Not found' });
  if (!project.port) return res.json({ running: true, static: true });
  const running = await checkPort(project.checkPort || project.port);
  res.json({ running, managed: processes.has(project.id) });
});

app.post('/api/projects/:id/start', (req, res) => {
  const project = PROJECTS.find(p => p.id === req.params.id);
  if (!project) return res.status(404).json({ error: 'Not found' });
  if (!project.cmd) return res.status(400).json({ error: 'No start command for this project' });
  if (processes.has(project.id)) return res.status(409).json({ error: 'Already managed by dashboard' });

  const [bin, ...args] = project.cmd;
  const proc = spawn(bin, args, { cwd: project.dir, shell: true, stdio: 'pipe' });
  processes.set(project.id, proc);
  proc.on('exit', () => processes.delete(project.id));

  res.json({ started: true, pid: proc.pid });
});

app.post('/api/projects/:id/stop', (req, res) => {
  const proc = processes.get(req.params.id);
  if (!proc) return res.status(404).json({ error: 'Not managed by dashboard' });

  // Kill entire process tree on Windows
  spawn('taskkill', ['/f', '/t', '/pid', String(proc.pid)], { shell: true });
  processes.delete(req.params.id);
  res.json({ stopped: true });
});

// ── Start ────────────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`Claude Board → http://localhost:${PORT}`);
});

// Genera las capturas de docs/Documentacion_Sistema/_imagenes con Chrome headless (CDP, sin red).
// Uso: node scripts/docgen/capturas.mjs   (Node 22+, WebSocket nativo)
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import net from 'node:net';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = join(ROOT, 'docs', 'Documentacion_Sistema', '_imagenes');
const URL0 = 'file:///' + join(ROOT, 'index.html').replace(/\\/g, '/');
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = Number(process.env.CDP_PORT || 9333);
const sleep = ms => new Promise(r => setTimeout(r, ms));

const libre = () => new Promise(r => { const s = net.connect(PORT, '127.0.0.1'); s.on('connect', () => { s.destroy(); r(false); }); s.on('error', () => r(true)); });
if (!(await libre())) { console.error('Puerto ' + PORT + ' ocupado'); process.exit(1); }
mkdirSync(OUT, { recursive: true });
const perfil = mkdtempSync(join(tmpdir(), 'capt-'));
const ch = spawn(CHROME, ['--headless=new', '--remote-debugging-port=' + PORT, '--user-data-dir=' + perfil,
  '--host-resolver-rules=MAP * ~NOTFOUND', '--no-first-run', '--window-size=1366,900', 'about:blank'], { stdio: 'ignore' });
console.log('Chrome PID', ch.pid);

let tab;
for (let i = 0; i < 50 && !tab; i++) { await sleep(200); try { tab = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find(t => t.type === 'page'); } catch {} }
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise(r => ws.onopen = r);
let seq = 0; const pend = new Map();
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
const cdp = (method, params = {}) => new Promise(r => { const id = ++seq; pend.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
const ev = async expr => { const r = await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return r.result?.result?.value; };

await cdp('Page.enable');
await cdp('Emulation.setDeviceMetricsOverride', { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false });
await cdp('Page.navigate', { url: URL0 }); await sleep(1500);

const faltan = [];
async function ir(hash) { await ev(`location.hash=${JSON.stringify(hash)}; location.reload()`); await sleep(1500); }
async function clic(sel) {
  const ok = await ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}); if(!e) return false; e.scrollIntoView({block:'center'}); e.click(); return true;})()`);
  await sleep(700); return ok;
}
async function foto(nombre) {
  await ev('window.scrollTo(0,0)'); await sleep(300);
  const r = await cdp('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(OUT, nombre), Buffer.from(r.result.data, 'base64')); console.log('ok', nombre);
}
async function shot(nombre, hash, ...clics) {
  await ir(hash);
  for (const s of clics) if (!(await clic(s))) { faltan.push(`${nombre}: no encontré ${s}`); console.log('FALTA', nombre, s); return; }
  await foto(nombre);
}
async function login(u, p) {
  await ev(`sessionStorage.clear(); location.hash=''; location.reload()`); await sleep(1500);
  await ev(`(()=>{const f=document.getElementById('loginForm'); f.usuario.value=${JSON.stringify(u)}; f.pass.value=${JSON.stringify(p)}; f.requestSubmit();})()`);
  await sleep(1200);
}

// Login
await ev(`sessionStorage.clear(); localStorage.clear(); location.hash=''; location.reload()`); await sleep(1500);
await foto('00-login.png');

// Administrador
await login('admin', 'admin123');
await shot('01-adm-panel.png', '#/panel');
await shot('02-adm-reservas.png', '#/reservas', '[data-action="cal-view"][data-v="dia"]');
await shot('02b-adm-reservas-semana.png', '#/reservas', '[data-action="cal-view"][data-v="semana"]');
await shot('02c-adm-reservas-lista.png', '#/reservas', '[data-action="cal-view"][data-v="lista"]');
await shot('02d-adm-nueva-reserva.png', '#/reservas', '[data-action="res-new"]');
await shot('02e-adm-detalle-reserva.png', '#/reservas', '[data-action="cal-view"][data-v="lista"]', '[data-action="res-open"]');
await shot('03-adm-bitacora.png', '#/vuelos');
await shot('03b-adm-registrar-vuelo.png', '#/vuelos', '[data-action="flight-new"]');
await shot('04-adm-aeronaves.png', '#/aeronaves');
const acId = await ev(`DB.s.aircraft[0].id`);
await shot('04b-adm-ficha-aeronave.png', '#/aeronave/' + acId);
await shot('04c-adm-editar-aeronave.png', '#/aeronave/' + acId, '[data-action="ac-edit"]');
await shot('04d-adm-documento.png', '#/aeronave/' + acId, '[data-action="ac-tab"][data-t="docs"]', '[data-action="doc-edit"]');
await shot('05-adm-mantenimiento.png', '#/mantenimiento');
await shot('05b-adm-item-programa.png', '#/mantenimiento', '[data-action="item-edit"]');
await shot('05c-adm-registrar-trabajo.png', '#/mantenimiento', '[data-action="maint-new"]');
await shot('05d-adm-reportar-novedad.png', '#/mantenimiento', '[data-action="squawk-new"]');
await shot('05e-adm-cerrar-novedad.png', '#/mantenimiento', '[data-action="squawk-close"]');
await shot('06-adm-combustible.png', '#/combustible');
await shot('06b-adm-registrar-carga.png', '#/combustible', '[data-action="fuel-new"]');
await shot('06c-adm-compra-combustible.png', '#/combustible', '[data-action="fuel-buy"]');
await shot('07-adm-aceite.png', '#/aceite');
await shot('07b-adm-registrar-aceite.png', '#/aceite', '[data-action="oil-new"]');
await shot('08-adm-pilotos.png', '#/pilotos');
await shot('08b-adm-editar-usuario.png', '#/pilotos', '[data-action="user-edit"]');
await shot('09-adm-cuentas.png', '#/cuentas');
const pilId = await ev(`DB.s.users.find(u=>u.usuario==='mrojas').id`);
await shot('09b-adm-estado-cuenta.png', '#/cuentas/' + pilId);
await shot('09c-adm-registrar-pago.png', '#/cuentas/' + pilId, '[data-action="tx-new"][data-tipo="abono"]');
await shot('10-adm-reportes.png', '#/reportes');
await shot('11-adm-avisos.png', '#/avisos');
await shot('11b-adm-publicar-aviso.png', '#/avisos', '[data-action="notice-new"]');
await shot('12-adm-perfil.png', '#/perfil');
await shot('13-adm-configuracion.png', '#/config');

// Mantenimiento
await login('taller', 'taller123');
const man = [['14-man-panel.png', '#/panel'], ['15-man-bitacora.png', '#/vuelos'], ['16-man-aeronaves.png', '#/aeronaves'], ['17-man-mantenimiento.png', '#/mantenimiento'], ['18-man-combustible.png', '#/combustible'], ['19-man-aceite.png', '#/aceite'], ['20-man-reportes.png', '#/reportes']];
for (const [n, h] of man) await shot(n, h);

// Piloto
await login('mrojas', 'piloto123');
await shot('21-pil-panel.png', '#/panel');
await shot('22-pil-reservas.png', '#/reservas');
await shot('22b-pil-nueva-reserva.png', '#/reservas', '[data-action="res-new"]');
await shot('23-pil-bitacora.png', '#/vuelos');
await shot('23b-pil-registrar-vuelo.png', '#/vuelos', '[data-action="flight-new"]');
await shot('24-pil-carga-combustible.png', '#/panel', '[data-action="fuel-new"]');
await shot('25-pil-cuenta.png', '#/cuenta');
await shot('26-pil-avisos.png', '#/avisos');
await shot('27-pil-perfil.png', '#/perfil');
// 28-adm-panel-oscuro.png: la app no tiene tema oscuro (sin reglas dark/prefers-color-scheme en css/js).

ws.close(); spawnSync("taskkill", ["/PID", String(ch.pid), "/T", "/F"]); await new Promise(r => ch.exitCode !== null ? r() : ch.on("exit", r)); await sleep(1500);
try { rmSync(perfil, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch { console.log("No pude borrar el perfil temporal", perfil); }
if (faltan.length) { console.log('FALTAN:\n' + faltan.join('\n')); process.exitCode = 2; }

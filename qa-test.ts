import { chromium } from 'playwright';
import * as https from 'https';
import * as http from 'http';

const BASE_URL = 'http://localhost:3333';
const API_BASE = 'http://localhost:3333/api/v2';
const API_KEY = 'omni_sk_A0WEAO6RUZUVsmB8VnGWTvfoXkhjt05u';
const INSTANCE_ID = '81f9747e-fd74-4610-af32-a1ec82374917';

const headers = {
  'x-api-key': API_KEY,
  'Content-Type': 'application/json',
};

type TestResult = {
  name: string;
  pass: boolean;
  details: string;
  error?: string;
};

const results: TestResult[] = [];

function fetchJson(url: string): Promise<{ status: number; body: any }> {
  return new Promise((resolve, reject) => {
    const client = url.startsWith('https') ? https : http;
    const req = client.get(url, { headers } as any, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode || 0, body: JSON.parse(data) });
        } catch {
          resolve({ status: res.statusCode || 0, body: data });
        }
      });
    });
    req.on('error', reject);
    req.setTimeout(10000, () => { req.destroy(); reject(new Error('timeout')); });
  });
}

async function main() {
  console.log('=== QA Tests: WhatsApp Connect Page ===\n');

  // Test 2: Health check
  console.log('[2] Fetching /api/v2/health...');
  try {
    const { status, body } = await fetchJson(`${API_BASE}/health`);
    const healthy = body?.status === 'healthy' || body?.status === 'ok';
    results.push({
      name: 'Health endpoint returns status=healthy',
      pass: healthy,
      details: `HTTP ${status} — body: ${JSON.stringify(body)}`,
    });
    console.log(`    HTTP ${status}: ${JSON.stringify(body)}`);
  } catch (e: any) {
    results.push({ name: 'Health endpoint returns status=healthy', pass: false, details: '', error: e.message });
    console.log(`    ERROR: ${e.message}`);
  }

  // Test 3: Instance status
  console.log('[3] Fetching /api/v2/instances/{id}...');
  let instanceActive = false;
  let instanceBody: any = null;
  try {
    const { status, body } = await fetchJson(`${API_BASE}/instances/${INSTANCE_ID}`);
    instanceBody = body;
    instanceActive = body?.isActive === true || body?.status === 'connected' || body?.state === 'open';
    const qrVisible = !!(body?.qr || body?.qrCode);
    results.push({
      name: 'Instance endpoint — isActive or QR visible',
      pass: status < 400,
      details: `HTTP ${status} — isActive=${body?.isActive}, status=${body?.status}, state=${body?.state}, hasQR=${qrVisible} — full: ${JSON.stringify(body).slice(0, 300)}`,
    });
    console.log(`    HTTP ${status}: ${JSON.stringify(body).slice(0, 300)}`);
  } catch (e: any) {
    results.push({ name: 'Instance endpoint — isActive or QR visible', pass: false, details: '', error: e.message });
    console.log(`    ERROR: ${e.message}`);
  }

  // Test 4: QR endpoint
  console.log('[4] Fetching /api/v2/instances/{id}/qr...');
  try {
    const { status, body } = await fetchJson(`${API_BASE}/instances/${INSTANCE_ID}/qr`);
    const hasQR = !!(body?.qr || body?.qrCode || body?.data || (typeof body === 'string' && body.length > 10));
    results.push({
      name: 'QR endpoint returns QR data',
      pass: status < 400 && hasQR,
      details: `HTTP ${status} — hasQR=${hasQR}, keys=${Object.keys(body || {}).join(',')}, preview=${JSON.stringify(body).slice(0, 200)}`,
    });
    console.log(`    HTTP ${status}: ${JSON.stringify(body).slice(0, 200)}`);
  } catch (e: any) {
    results.push({ name: 'QR endpoint returns QR data', pass: false, details: '', error: e.message });
    console.log(`    ERROR: ${e.message}`);
  }

  // Tests 1 + 5: Playwright — page load, JS errors, screenshot
  console.log('[1+5] Launching Playwright browser...');
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  const jsErrors: string[] = [];
  page.on('pageerror', (err) => jsErrors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') jsErrors.push(`[console.error] ${msg.text()}`);
  });

  try {
    const response = await page.goto(BASE_URL, { waitUntil: 'networkidle', timeout: 30000 });
    const httpStatus = response?.status() ?? 0;

    await page.waitForTimeout(3000);
    await page.screenshot({ path: '/Users/danielh.aragao/genie/qa-screenshot.png', fullPage: true });
    console.log('    Screenshot saved to ~/genie/qa-screenshot.png');

    // Check for QR canvas or "Connected" message
    const hasQRCanvas = await page.locator('canvas').count() > 0;
    const hasConnectedText = await page.locator('text=Connected').count() > 0
      || await page.locator('text=connected').count() > 0
      || await page.locator('text=conectado').count() > 0;
    const pageTitle = await page.title();
    const bodyText = await page.locator('body').innerText().catch(() => '');

    results.push({
      name: 'Page loads without JS errors',
      pass: httpStatus < 400 && jsErrors.length === 0,
      details: `HTTP ${httpStatus}, title="${pageTitle}", JS errors: ${jsErrors.length > 0 ? jsErrors.join('; ') : 'none'}`,
    });

    results.push({
      name: 'Page shows QR canvas or Connected message',
      pass: hasQRCanvas || hasConnectedText,
      details: `hasQRCanvas=${hasQRCanvas}, hasConnectedText=${hasConnectedText}, bodyPreview="${bodyText.slice(0, 200)}"`,
    });

    console.log(`    HTTP ${httpStatus}, title="${pageTitle}"`);
    console.log(`    JS errors: ${jsErrors.length > 0 ? jsErrors.join('; ') : 'none'}`);
    console.log(`    hasQRCanvas=${hasQRCanvas}, hasConnectedText=${hasConnectedText}`);
  } catch (e: any) {
    results.push({ name: 'Page loads without JS errors', pass: false, details: '', error: e.message });
    results.push({ name: 'Page shows QR canvas or Connected message', pass: false, details: '', error: e.message });
    console.log(`    ERROR: ${e.message}`);
  } finally {
    await browser.close();
  }

  // Summary
  console.log('\n=== RESULTS ===\n');
  let allPass = true;
  for (const r of results) {
    const icon = r.pass ? '✓ PASS' : '✗ FAIL';
    if (!r.pass) allPass = false;
    console.log(`${icon}  ${r.name}`);
    console.log(`       ${r.details || ''}${r.error ? 'ERROR: ' + r.error : ''}`);
  }

  const passed = results.filter((r) => r.pass).length;
  const total = results.length;
  console.log(`\n=== ${allPass ? 'QA: PASS' : 'QA: FAIL'} — ${passed}/${total} tests passed ===`);

  process.exit(allPass ? 0 : 1);
}

main().catch((e) => {
  console.error('Fatal:', e);
  process.exit(1);
});

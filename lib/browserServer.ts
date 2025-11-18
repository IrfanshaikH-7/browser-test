import { chromium, Browser, Page } from 'playwright';

let browser: Browser | null = null;
const sessions = new Map<string, Page>();

export async function getBrowser() {
  if (!browser) {
    browser = await chromium.launch({ 
      headless: true,
      args: ['--enable-features=NetworkService,NetworkServiceInProcess']
    });
  }
  return browser;
}

export async function createSession(sessionId: string, url: string) {
  const browser = await getBrowser();
  const page = await browser.newPage({
    recordVideo: {
      dir: `./videos/${sessionId}`,
      size: { width: 1280, height: 720 }
    }
  });
  
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  
  sessions.set(sessionId, page);
  return page;
}

export function getSession(sessionId: string) {
  return sessions.get(sessionId);
}

export async function closeSession(sessionId: string) {
  const page = sessions.get(sessionId);
  if (page) {
    await page.close();
    sessions.delete(sessionId);
  }
}

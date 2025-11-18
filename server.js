const { createServer } = require('http');
const { parse } = require('url');
const next = require('next');
const { Server } = require('socket.io');
const { chromium } = require('playwright');

const dev = process.env.NODE_ENV !== 'production';
const hostname = 'localhost';
const port = 3009;

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

let browser = null;
const sessions = new Map();

app.prepare().then(async () => {
  const httpServer = createServer(async (req, res) => {
    const parsedUrl = parse(req.url, true);
    await handle(req, res, parsedUrl);
  });

  const io = new Server(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
      credentials: true
    }
  });

  // Launch browser once
  browser = await chromium.launch({ headless: true });

  io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);
    let page = null;
    let cdp = null;

    socket.on('init', async ({ url }) => {
      try {
        page = await browser.newPage();
        await page.setViewportSize({ width: 1280, height: 720 });

        // Get CDP session
        cdp = await page.context().newCDPSession(page);

        // Start screencast
        await cdp.send('Page.startScreencast', {
          format: 'jpeg',
          quality: 75,
          maxWidth: 1280,
          maxHeight: 720,
          everyNthFrame: 1
        });

        // Stream frames to client
        cdp.on('Page.screencastFrame', async (frame) => {
          socket.emit('frame', frame.data);
          await cdp.send('Page.screencastFrameAck', { sessionId: frame.sessionId });
        });

        // Load page
        await page.goto(url, { waitUntil: 'domcontentloaded' });

        sessions.set(socket.id, { page, cdp });
        socket.emit('ready');
      } catch (error) {
        socket.emit('error', error.message);
      }
    });

    socket.on('click', async ({ x, y }) => {
      if (page) {
        await page.mouse.click(x, y);
      }
    });

    socket.on('type', async ({ text }) => {
      if (page) {
        await page.keyboard.type(text);
      }
    });

    socket.on('scroll', async ({ deltaY }) => {
      if (page) {
        await page.mouse.wheel(0, deltaY);
      }
    });

    socket.on('disconnect', async () => {
      console.log('Client disconnected:', socket.id);
      if (cdp) await cdp.send('Page.stopScreencast');
      if (page) await page.close();
      sessions.delete(socket.id);
    });
  });

  httpServer.listen(port, (err) => {
    if (err) throw err;
    console.log(`> Ready on http://${hostname}:${port}`);
  });
});

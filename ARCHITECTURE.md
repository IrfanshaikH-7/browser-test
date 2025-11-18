# Job Application Tracker - Technical Architecture

## System Overview

This application allows users to apply to jobs without leaving the main interface. It supports two modes:
1. **Iframe Mode** - For sites that allow embedding (Greenhouse, Lever)
2. **Remote Browser Mode** - For sites that block iframes (Workday, etc.)

---

## MODE 1: IFRAME EMBEDDING (Simple)

### How It Works
```
User clicks job → Iframe loads URL → User interacts directly → Form submits
```

### Frontend Flow
1. **Job Selection**
   - User clicks job from sidebar
   - `setSelectedJob(job)` updates state
   - React re-renders right panel

2. **Iframe Rendering**
   ```tsx
   {selectedJob.embeddable ? (
     <iframe src={selectedJob.url} />
   ) : (
     <BrowserView url={selectedJob.url} />
   )}
   ```

3. **User Interaction**
   - All clicks, typing, scrolling happen DIRECTLY in iframe
   - No backend involved
   - Browser handles everything natively

### Limitations
- Only works if site allows embedding
- Sites with `X-Frame-Options: DENY` will fail
- No control over the embedded content

---

## MODE 2: REMOTE BROWSER (Complex)

### Architecture Diagram
```
Frontend (React)
    ↕ WebSocket
Custom Node Server (server.js)
    ↕ CDP Protocol
Playwright Browser (Chromium)
    ↕ HTTP
Target Website (Workday, etc.)
```

### Component Breakdown

#### 1. Custom Server (`server.js`)
**Purpose:** Bridge between frontend and Playwright browser

**Startup:**
```javascript
1. Launch Next.js app
2. Create HTTP server
3. Attach Socket.IO to server
4. Launch Playwright Chromium browser (headless)
5. Listen on port 3000
```

**Socket.IO Events:**
- `connection` - New client connects
- `init` - Client requests new browser session
- `click` - Client sends click coordinates
- `type` - Client sends keystroke
- `scroll` - Client sends scroll delta
- `disconnect` - Client closes, cleanup browser

---

#### 2. Browser Session Lifecycle

**A. Initialization (`init` event)**
```javascript
Client emits: { url: "https://workday.com/job/123" }

Server:
1. browser.newPage() → Create new tab
2. page.setViewportSize({ width: 1280, height: 720 })
3. page.context().newCDPSession(page) → Get CDP access
4. cdp.send('Page.startScreencast', {...}) → Start video stream
5. page.goto(url) → Load the job application page
6. Store session: sessions.set(socketId, { page, cdp })
7. Emit 'ready' to client
```

**B. Frame Streaming (Automatic)**
```javascript
CDP Event: 'Page.screencastFrame'
↓
Chrome captures JPEG frame (75% quality, 1280x720)
↓
Server receives frame.data (base64 string)
↓
socket.emit('frame', frame.data) → Send to client
↓
cdp.send('Page.screencastFrameAck') → Tell Chrome we got it
↓
Chrome sends next frame
```

**Frame Rate:** ~5-10 FPS (Chrome decides based on page changes)

---

#### 3. User Interactions

**A. CLICK**
```
Frontend:
1. User clicks on image at screen position (500, 300)
2. Get image dimensions: rect = img.getBoundingClientRect()
3. Calculate relative position: clickX = 500 - rect.left
4. Scale to browser viewport:
   x = clickX * (1280 / rect.width)
   y = clickY * (720 / rect.height)
5. socket.emit('click', { x: 640, y: 360 })

Backend:
1. Receive { x: 640, y: 360 }
2. page.mouse.click(640, 360)
3. Playwright moves mouse and clicks in browser
4. CDP automatically captures new frame
5. New frame sent to client
```

**B. TYPING**
```
Frontend:
1. User presses 'a' key
2. onKeyDown event fires
3. socket.emit('type', { text: 'a' })

Backend:
1. Receive { text: 'a' }
2. page.keyboard.type('a')
3. Playwright types in focused input
4. CDP captures frame with new text
5. Frame sent to client
```

**C. SCROLLING**
```
Frontend:
1. User scrolls mouse wheel
2. onWheel event: deltaY = 100
3. socket.emit('scroll', { deltaY: 100 })

Backend:
1. Receive { deltaY: 100 }
2. page.mouse.wheel(0, 100)
3. Playwright scrolls page down
4. CDP captures scrolled view
5. Frame sent to client
```

---

#### 4. Frontend Component (`BrowserView.tsx`)

**State:**
```typescript
screenshot: string        // Base64 JPEG from CDP
loading: boolean         // Initial load state
socketRef: Socket        // WebSocket connection
imgRef: HTMLImageElement // For coordinate calculation
```

**Lifecycle:**
```
Mount:
1. io() → Connect to Socket.IO server
2. socket.emit('init', { url }) → Request browser session
3. socket.on('ready') → setLoading(false)
4. socket.on('frame') → setScreenshot(frameData)

Unmount:
1. socket.disconnect() → Close connection
2. Server cleans up browser page
```

**Rendering:**
```tsx
<img src={`data:image/jpeg;base64,${screenshot}`} />
```
- Image updates every time new frame arrives
- React re-renders with new base64 data

---

## PERFORMANCE CHARACTERISTICS

### Iframe Mode
- **Latency:** 0ms (native browser)
- **CPU:** Minimal
- **Network:** Direct to target site
- **Limitations:** Only works if site allows

### Remote Browser Mode
- **Latency:** 100-300ms per interaction
- **CPU:** High (Chromium + CDP encoding)
- **Network:** 
  - Upstream: ~50KB/s (frames)
  - Downstream: Minimal (events)
- **Memory:** ~200MB per session

---

## DATA FLOW EXAMPLES

### Example 1: User Types Name

```
1. User types "John" (4 keystrokes)

Frontend:
- 'J' → socket.emit('type', {text: 'J'})
- 'o' → socket.emit('type', {text: 'o'})
- 'h' → socket.emit('type', {text: 'h'})
- 'n' → socket.emit('type', {text: 'n'})

Backend (for each):
- page.keyboard.type('J')
- CDP captures frame
- socket.emit('frame', base64Data)

Frontend:
- Receives 4 frames
- Updates image 4 times
- User sees "John" appear
```

### Example 2: User Clicks Submit Button

```
1. User clicks at screen position (800, 600)

Frontend:
- Calculate: x=640, y=480 (scaled)
- socket.emit('click', {x: 640, y: 480})

Backend:
- page.mouse.click(640, 480)
- Button gets clicked
- Page navigates to confirmation
- CDP captures new page
- socket.emit('frame', confirmationPageData)

Frontend:
- Image updates to show confirmation
```

---

## PAYLOAD STRUCTURES

### WebSocket Events

**init**
```json
{
  "url": "https://zoom.wd5.myworkdayjobs.com/job/123"
}
```

**click**
```json
{
  "x": 640,
  "y": 360
}
```

**type**
```json
{
  "text": "a"
}
```

**scroll**
```json
{
  "deltaY": 100
}
```

**frame** (server → client)
```json
"/9j/4AAQSkZJRgABAQAAAQABAAD..." // Base64 JPEG
```

---

## CHROME DEVTOOLS PROTOCOL (CDP)

### What is CDP?
Low-level protocol to control Chrome/Chromium. Used by:
- Chrome DevTools
- Puppeteer
- Playwright
- Browserless.io

### Key CDP Commands Used

**Page.startScreencast**
```javascript
{
  format: 'jpeg',      // Image format
  quality: 75,         // 0-100
  maxWidth: 1280,      // Viewport width
  maxHeight: 720,      // Viewport height
  everyNthFrame: 1     // Capture every frame
}
```

**Page.screencastFrame** (Event)
```javascript
{
  data: "base64String",  // JPEG image
  sessionId: 123,        // Frame ID
  metadata: {
    timestamp: 1234567890
  }
}
```

**Page.screencastFrameAck**
```javascript
{
  sessionId: 123  // Acknowledge frame received
}
```

---

## SCALING CONSIDERATIONS

### Single User
- 1 browser instance
- Multiple pages (one per job)
- ~200MB RAM per page

### Multiple Users
- Need browser pooling
- Session management
- Consider: Browserless.io, Puppeteer Cluster

### Production Recommendations
1. Use managed service (Browserless.io)
2. Implement session timeouts
3. Add rate limiting
4. Monitor memory usage
5. Scale horizontally with load balancer

---

## DEBUGGING

### Check WebSocket Connection
```javascript
// Browser console
socket.on('connect', () => console.log('Connected'));
socket.on('frame', (data) => console.log('Frame received'));
```

### Check CDP Frames
```javascript
// server.js
cdp.on('Page.screencastFrame', (frame) => {
  console.log('Frame size:', frame.data.length);
});
```

### Check Playwright Actions
```javascript
// server.js
await page.mouse.click(x, y);
console.log('Clicked at:', x, y);
```

---

## COMPARISON: Iframe vs Remote Browser

| Feature | Iframe | Remote Browser |
|---------|--------|----------------|
| Latency | 0ms | 100-300ms |
| CPU Usage | Minimal | High |
| Works with all sites | No | Yes |
| File uploads | Native | Complex |
| Form autofill | Native | Manual |
| Cost | Free | Expensive |
| Setup complexity | Simple | Complex |

---

## NEXT STEPS: AI AUTOMATION

### Concept
Use AI (GPT-4 Vision) to:
1. Analyze screenshot
2. Detect form fields
3. Auto-fill information
4. Handle errors
5. Upload files

### Implementation Approach
```
1. CDP sends frame to frontend
2. Frontend sends frame to AI API
3. AI analyzes: "I see a name field at (x, y)"
4. AI generates actions: click(x,y), type("John")
5. Frontend executes actions via WebSocket
6. Repeat until form complete
```

### File Upload Challenge
- Playwright can handle: `page.setInputFiles(selector, 'path')`
- Need file from user's machine
- Solution: Upload to temp server, give path to Playwright

Would you like me to implement the AI automation next?

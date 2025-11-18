'use client'

import { useState, useEffect, useRef } from 'react';

interface BrowserViewRTProps {
  url: string;
}

export default function BrowserViewRT({ url }: BrowserViewRTProps) {
  const [screenshot, setScreenshot] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const wsRef = useRef<WebSocket | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const ws = new WebSocket(`ws://localhost:3000/api/browser-ws`);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({ action: 'init', url }));
      setLoading(false);
    };

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.type === 'screenshot') {
        setScreenshot(msg.data);
      }
    };

    return () => {
      ws.close();
    };
  }, [url]);

  const handleClick = (e: React.MouseEvent<HTMLImageElement>) => {
    if (!wsRef.current || !imgRef.current) return;

    const rect = imgRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;
    
    const scaleX = 1280 / rect.width;
    const scaleY = 720 / rect.height;
    
    const x = Math.round(clickX * scaleX);
    const y = Math.round(clickY * scaleY);

    wsRef.current.send(JSON.stringify({ action: 'click', x, y }));
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    if (!wsRef.current) return;
    wsRef.current.send(JSON.stringify({ action: 'scroll', deltaY: e.deltaY }));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="animate-spin text-4xl mb-2">⏳</div>
          <p className="text-gray-600">Connecting...</p>
        </div>
      </div>
    );
  }

  return (
    <div 
      className="w-full h-full cursor-pointer flex items-center justify-center bg-gray-100"
      onWheel={handleWheel}
    >
      {screenshot && (
        <img 
          ref={imgRef}
          src={`data:image/jpeg;base64,${screenshot}`} 
          alt="Browser view"
          className="max-w-full max-h-full object-contain"
          onClick={handleClick}
        />
      )}
    </div>
  );
}

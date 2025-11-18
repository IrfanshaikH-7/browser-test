'use client'

import { useState, useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';

interface BrowserViewProps {
  url: string;
}

export default function BrowserView({ url }: BrowserViewProps) {
  const [screenshot, setScreenshot] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const socketRef = useRef<Socket | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const socket = io('https://6s3wlxz9-3009.inc1.devtunnels.ms', {
      transports: ['websocket', 'polling'],
      withCredentials: true
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('init', { url });
    });

    socket.on('ready', () => {
      setLoading(false);
    });

    socket.on('frame', (frameData: string) => {
      setScreenshot(frameData);
    });

    socket.on('error', (error: string) => {
      console.error('Browser error:', error);
    });

    return () => {
      socket.disconnect();
    };
  }, [url]);

  const handleClick = (e: React.MouseEvent<HTMLImageElement>) => {
    if (!socketRef.current || !imgRef.current) return;

    const rect = imgRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;
    
    const scaleX = 1280 / rect.width;
    const scaleY = 720 / rect.height;
    
    const x = Math.round(clickX * scaleX);
    const y = Math.round(clickY * scaleY);

    socketRef.current.emit('click', { x, y });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!socketRef.current) return;
    if (e.key.length === 1) {
      socketRef.current.emit('type', { text: e.key });
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    if (!socketRef.current) return;
    socketRef.current.emit('scroll', { deltaY: e.deltaY });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full bg-gradient-to-br from-blue-50 to-gray-100">
        <div className="text-center">
          <div className="animate-pulse text-6xl mb-4">🌐</div>
          <p className="text-gray-700 font-medium text-lg">Loading application...</p>
          <p className="text-gray-500 text-sm mt-2">Connecting to browser...</p>
        </div>
      </div>
    );
  }

  return (
    <div 
      className="w-full h-full cursor-pointer flex items-center justify-center bg-gray-100"
      onKeyDown={handleKeyDown}
      onWheel={handleWheel}
      tabIndex={0}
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

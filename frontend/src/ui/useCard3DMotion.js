import { useCallback, useEffect, useRef, useState } from 'react';

// Shared Hook für iPhone/Android Gyroskop + 60fps DOM-Ref 3D-Tilt + Drag/Tap
export function useCard3DMotion({ enabled = true, tiltRef }) {
  const [gyroState, setGyroState] = useState(() => {
    if (typeof window === 'undefined') return 'unsupported';
    const hasOrient = 'DeviceOrientationEvent' in window;
    const hasMotion = 'DeviceMotionEvent' in window;
    if (!hasOrient && !hasMotion) return 'unsupported';
    const needsPerm =
      typeof window.DeviceOrientationEvent?.requestPermission === 'function' ||
      typeof window.DeviceMotionEvent?.requestPermission === 'function';
    return needsPerm ? 'prompt' : 'granted';
  });
  const [gyroActiveLive, setGyroActiveLive] = useState(false);

  const cardDragRef = useRef({ active: false, startX: 0, startY: 0, moved: false });
  const targetTiltRef = useRef({ x: 0, y: 0 });
  const currentTiltRef = useRef({ x: 0, y: 0 });
  const gyroBaseRef = useRef(null);
  const accelBaseRef = useRef(null);

  const requestGyroPermission = useCallback(async () => {
    if (typeof window === 'undefined') return;
    let granted = false;
    try {
      if (typeof window.DeviceOrientationEvent?.requestPermission === 'function') {
        const res = await window.DeviceOrientationEvent.requestPermission();
        if (res === 'granted') granted = true;
      } else if ('DeviceOrientationEvent' in window) {
        granted = true;
      }
      if (typeof window.DeviceMotionEvent?.requestPermission === 'function') {
        try {
          const resM = await window.DeviceMotionEvent.requestPermission();
          if (resM === 'granted') granted = true;
        } catch {
          // ignore
        }
      }
      setGyroState(granted ? 'granted' : 'prompt');
    } catch {
      setGyroState('prompt');
    }
  }, []);

  // 60fps rAF Transform-Loop direkt aufs DOM-Ref (0 React Re-Renders)
  useEffect(() => {
    if (!enabled) return undefined;
    let rafId = null;

    const tick = () => {
      const cur = currentTiltRef.current;
      const tgt = targetTiltRef.current;
      const factor = cardDragRef.current.active ? 0.35 : 0.16;
      cur.x += (tgt.x - cur.x) * factor;
      cur.y += (tgt.y - cur.y) * factor;

      if (tiltRef.current) {
        tiltRef.current.style.transform = `rotateX(${cur.x.toFixed(2)}deg) rotateY(${cur.y.toFixed(2)}deg)`;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [enabled, tiltRef]);

  // Gyroskop + Accelerometer-Fallback
  useEffect(() => {
    if (!enabled || gyroState !== 'granted') return undefined;
    gyroBaseRef.current = null;
    accelBaseRef.current = null;
    let gotOrientation = false;

    const handleOrientation = (ev) => {
      if (cardDragRef.current.active) return;
      const beta = typeof ev.beta === 'number' ? ev.beta : null;
      const gamma = typeof ev.gamma === 'number' ? ev.gamma : null;
      if (beta === null || gamma === null) return;

      if (!gotOrientation) {
        gotOrientation = true;
        setGyroActiveLive(true);
      }
      if (!gyroBaseRef.current) {
        gyroBaseRef.current = { beta, gamma };
      }

      const dBeta = beta - gyroBaseRef.current.beta;
      const dGamma = gamma - gyroBaseRef.current.gamma;

      targetTiltRef.current = {
        x: Math.max(-22, Math.min(22, -dBeta * 0.85)),
        y: Math.max(-28, Math.min(28, dGamma * 0.95)),
      };
    };

    const handleMotion = (ev) => {
      if (gotOrientation || cardDragRef.current.active) return;
      const ag = ev.accelerationIncludingGravity;
      if (!ag || typeof ag.x !== 'number' || typeof ag.y !== 'number') return;

      setGyroActiveLive(true);
      if (!accelBaseRef.current) {
        accelBaseRef.current = { x: ag.x, y: ag.y };
      }
      const dx = ag.x - accelBaseRef.current.x;
      const dy = ag.y - accelBaseRef.current.y;

      targetTiltRef.current = {
        x: Math.max(-22, Math.min(22, dy * 4.5)),
        y: Math.max(-28, Math.min(28, dx * 5.2)),
      };
    };

    window.addEventListener('deviceorientation', handleOrientation, false);
    window.addEventListener('devicemotion', handleMotion, false);
    return () => {
      window.removeEventListener('deviceorientation', handleOrientation, false);
      window.removeEventListener('devicemotion', handleMotion, false);
    };
  }, [enabled, gyroState]);

  const createPointerHandlers = (onTap) => ({
    onPointerDown: (e) => {
      e.stopPropagation();
      if (!enabled) return;
      cardDragRef.current = { active: true, startX: e.clientX, startY: e.clientY, moved: false };
      e.currentTarget.setPointerCapture?.(e.pointerId);
    },
    onPointerMove: (e) => {
      e.stopPropagation();
      if (!cardDragRef.current.active || !enabled) return;
      const dx = e.clientX - cardDragRef.current.startX;
      const dy = e.clientY - cardDragRef.current.startY;
      if (Math.hypot(dx, dy) > 8) cardDragRef.current.moved = true;

      targetTiltRef.current = {
        x: Math.max(-22, Math.min(22, -dy * 0.22)),
        y: Math.max(-28, Math.min(28, dx * 0.25)),
      };
    },
    onPointerUp: (e) => {
      e.stopPropagation();
      if (!cardDragRef.current.active) return;
      const wasTap = !cardDragRef.current.moved;
      cardDragRef.current.active = false;
      targetTiltRef.current = { x: 0, y: 0 };
      if (wasTap && onTap) onTap();
    },
    onPointerCancel: () => {
      cardDragRef.current.active = false;
      targetTiltRef.current = { x: 0, y: 0 };
    },
  });

  return { gyroState, gyroActiveLive, requestGyroPermission, createPointerHandlers };
}

/**
 * Contrôles de fenêtre bureau.
 * - Si un shell Electron/Tauri expose `window.preuvileoDesktop`, on l'utilise.
 * - Sinon, fallback navigateur (simulation frontend).
 */

export type WindowControlMode = 'native' | 'web';

declare global {
  interface Window {
    preuvileoDesktop?: {
      minimize?: () => void;
      maximize?: () => void;
      unmaximize?: () => void;
      close?: () => void;
      isMaximized?: () => boolean;
    };
  }
}

export function getWindowControlMode(): WindowControlMode {
  return typeof window !== 'undefined' && window.preuvileoDesktop
    ? 'native'
    : 'web';
}

export function nativeMinimize(): boolean {
  if (window.preuvileoDesktop?.minimize) {
    window.preuvileoDesktop.minimize();
    return true;
  }
  return false;
}

export function nativeToggleMaximize(): boolean | null {
  const api = window.preuvileoDesktop;
  if (!api?.maximize) return null;
  const maximized = api.isMaximized?.() ?? false;
  if (maximized && api.unmaximize) {
    api.unmaximize();
    return false;
  }
  api.maximize();
  return true;
}

export function nativeClose(): boolean {
  if (window.preuvileoDesktop?.close) {
    window.preuvileoDesktop.close();
    return true;
  }
  return false;
}

/** Agrandir / restaurer via Fullscreen API (fallback web). */
export async function webToggleFullscreen(): Promise<boolean> {
  if (!document.fullscreenElement) {
    await document.documentElement.requestFullscreen();
    return true;
  }
  await document.exitFullscreen();
  return false;
}

export function isWebFullscreen(): boolean {
  return Boolean(document.fullscreenElement);
}

import { createContext, useContext } from 'react';

// A motion-graphic clip is laid out in its own design box (e.g. 1920x1080),
// then scaled to the canvas; useVideoConfig() reports the canvas instead.
// Native components that size things from the frame read this.
export const NativeBoxContext = createContext<{ width: number; height: number }>({ width: 1920, height: 1080 });

export const useNativeBox = () => useContext(NativeBoxContext);

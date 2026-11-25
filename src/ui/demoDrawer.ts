import { createContext } from 'react';

/** Lets screens open the demo drawer on phones (on desktop the demo panel is always visible). */
export const DemoDrawerContext = createContext<() => void>(() => {});

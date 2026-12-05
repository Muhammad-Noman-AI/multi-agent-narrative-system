import { createContext, useContext } from 'react';

// Home-page popups: any section can open "Start a story" or "Write your own" without prop drilling.
export const DialogContext = createContext({ openStart: () => {}, openCreate: () => {} });
export const useDialogs = () => useContext(DialogContext);

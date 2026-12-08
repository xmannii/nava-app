import type { LucideIcon } from 'lucide-react-native';
import * as React from 'react';

export type DialogRequest = {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'default' | 'destructive';
  icon?: LucideIcon;
};

type ActiveDialog = DialogRequest & {
  resolve: (confirmed: boolean) => void;
};

let currentDialog: ActiveDialog | null = null;
const listeners = new Set<() => void>();

function notify() {
  for (const fn of listeners) fn();
}

export function confirmDialog(request: DialogRequest): Promise<boolean> {
  return new Promise((resolve) => {
    currentDialog = { ...request, resolve };
    notify();
  });
}

export function closeDialog(confirmed: boolean) {
  const active = currentDialog;
  currentDialog = null;
  notify();
  active?.resolve(confirmed);
}

export function useActiveDialog(): ActiveDialog | null {
  return React.useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => currentDialog,
  );
}

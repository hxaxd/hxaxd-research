'use client';

import * as Menu from '@radix-ui/react-context-menu';
import type { MouseEvent, ReactElement, ReactNode } from 'react';
import { toast } from 'sonner';

export function ContextMenu({ trigger, children, allowNativeSelection = false, onCloseAutoFocus }: {
  trigger: ReactElement;
  children: ReactNode;
  allowNativeSelection?: boolean;
  onCloseAutoFocus?: (event: Event) => void;
}) {
  function preserveNative(event: MouseEvent) {
    const target = event.target instanceof Element ? event.target : null;
    if (event.shiftKey || target?.closest('input, textarea, select, [contenteditable="true"], [contenteditable=""]') ||
      (allowNativeSelection && (window.getSelection()?.toString().trim() || target?.closest('a[href], img, audio, video')))) {
      event.stopPropagation();
    }
  }

  return <Menu.Root modal={false}>
    <Menu.Trigger asChild onContextMenuCapture={preserveNative} style={{ WebkitTouchCallout: 'default' }}>{trigger}</Menu.Trigger>
    <Menu.Portal>
      <Menu.Content className="menu-surface" collisionPadding={8} onCloseAutoFocus={onCloseAutoFocus}
        onContextMenu={event => event.stopPropagation()}>
        {children}
      </Menu.Content>
    </Menu.Portal>
  </Menu.Root>;
}

export function ContextMenuItem({ danger, ...props }: React.ComponentProps<typeof Menu.Item> & { danger?: boolean }) {
  return <Menu.Item {...props} className={danger ? 'menu-item menu-item-danger' : 'menu-item'} />;
}

export function ContextMenuSeparator() {
  return <Menu.Separator className="menu-separator" />;
}

export async function copyToClipboard(text: string, successMessage: string, errorMessage?: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(successMessage);
  } catch (error) {
    toast.error(errorMessage ?? (error as Error).message);
  }
}

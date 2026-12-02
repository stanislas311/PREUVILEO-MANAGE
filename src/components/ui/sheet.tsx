import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  surfaceContentZIndex,
  surfaceOverlayZIndex,
  useSurfaceLayer,
} from '@/lib/surfaceLayers';

const SheetOpenContext = React.createContext(false);

const Sheet: React.FC<React.ComponentPropsWithoutRef<typeof DialogPrimitive.Root>> = ({
  open = false,
  ...props
}) => (
  <SheetOpenContext.Provider value={Boolean(open)}>
    <DialogPrimitive.Root open={open} {...props} />
  </SheetOpenContext.Provider>
);
Sheet.displayName = 'Sheet';

const SheetTrigger = DialogPrimitive.Trigger;
const SheetClose = DialogPrimitive.Close;
const SheetPortal = DialogPrimitive.Portal;

const SheetOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
  data-sheet-overlay
  className={cn(
    'fixed inset-0 bg-slate-950/50 backdrop-blur-sm transition-all duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
      className
    )}
    {...props}
    ref={ref}
  />
));
SheetOverlay.displayName = DialogPrimitive.Overlay.displayName;

interface SheetContentProps
  extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> {
  side?: 'top' | 'bottom' | 'left' | 'right';
}

const SheetContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  SheetContentProps
>(({ side = 'right', className, children, style, ...props }, ref) => {
  const returnFocusRef = React.useRef<HTMLElement | null>(null);
  const isOpen = React.useContext(SheetOpenContext);
  const surfaceLayer = useSurfaceLayer(isOpen);

  return (
    <SheetPortal>
      <SheetOverlay style={{ zIndex: surfaceOverlayZIndex(surfaceLayer) }} />
      <DialogPrimitive.Content
        ref={ref}
        data-ui-sheet
        onOpenAutoFocus={() => {
          returnFocusRef.current =
            document.activeElement instanceof HTMLElement ? document.activeElement : null;
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (returnFocusRef.current?.isConnected) {
            returnFocusRef.current.focus({ preventScroll: true });
          }
        }}
        style={{ ...style, zIndex: surfaceContentZIndex(surfaceLayer) }}
        className={cn(
          'fixed inset-y-0 right-0 flex h-[100dvh] max-h-[100dvh] min-h-0 w-full flex-col overflow-hidden border-l border-slate-200 bg-white p-6 shadow-modal transition ease-in-out duration-250 dark:border-slate-800 dark:bg-slate-900',
          side === 'right' ? 'sm:max-w-xl md:max-w-2xl' : '',
          side === 'left' ? 'left-0 right-auto sm:max-w-xl md:max-w-2xl' : '',
          side === 'top' ? 'inset-x-0 bottom-auto h-auto max-h-[100dvh] w-full' : '',
          side === 'bottom' ? 'inset-x-0 top-auto h-auto max-h-[100dvh] w-full' : '',
          className
        )}
        {...props}
      >
        {children}
        <DialogPrimitive.Close className="absolute right-4 top-4 rounded-xl p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus:outline-none dark:hover:bg-slate-800">
          <X className="h-5 w-5" />
          <span className="sr-only">Fermer</span>
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </SheetPortal>
  );
});
SheetContent.displayName = DialogPrimitive.Content.displayName;

const SheetHeader = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    data-sheet-header
    className={cn('flex flex-col space-y-2 text-left mb-6 pb-4 border-b border-slate-100 dark:border-slate-800', className)}
    {...props}
  />
);
SheetHeader.displayName = 'SheetHeader';

const SheetTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn('text-xl font-semibold text-slate-900 dark:text-white', className)}
    {...props}
  />
));
SheetTitle.displayName = DialogPrimitive.Title.displayName;

const SheetDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn('text-sm text-slate-500 dark:text-slate-400', className)}
    {...props}
  />
));
SheetDescription.displayName = DialogPrimitive.Description.displayName;

const SheetFooter = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    data-sheet-footer
    className={cn('flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-3 pt-6 border-t border-slate-100 dark:border-slate-800 mt-6', className)}
    {...props}
  />
);
SheetFooter.displayName = 'SheetFooter';

export {
  Sheet,
  SheetTrigger,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetFooter,
  SheetTitle,
  SheetDescription,
};

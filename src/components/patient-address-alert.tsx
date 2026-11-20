import { AlertDialog, AlertDialogContent, AlertDialogTitle, AlertDialogDescription, AlertDialogAction } from './ui/alert-dialog';
import { Button } from './ui/button';

export function PatientAddressAlert({ message, onClose }: { message: string; onClose: () => void }) {
  return <AlertDialog open={!!message} onOpenChange={open => { if (!open) onClose(); }}><AlertDialogContent className="max-w-[calc(100%-2rem)] sm:max-w-lg"><AlertDialogTitle>Adresse à compléter</AlertDialogTitle><AlertDialogDescription className="text-base font-semibold text-foreground">{message}</AlertDialogDescription><AlertDialogAction asChild><Button variant="medical">Compléter l’adresse</Button></AlertDialogAction></AlertDialogContent></AlertDialog>;
}
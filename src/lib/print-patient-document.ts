import { supabase } from '@/integrations/supabase/client';

export async function printPatientDocument(storagePath: string | null) {
  if (!storagePath) throw new Error('PDF pas encore archivé.');
  const popup = window.open('about:blank', '_blank');
  if (!popup) throw new Error('Autorisez l’ouverture du PDF pour imprimer le document.');
  popup.opener = null;
  try {
    const { data, error } = await supabase.storage.from('patient-documents').download(storagePath);
    if (error || !data) throw new Error('Ouverture du document refusée.');
    const url = URL.createObjectURL(new Blob([data], { type: 'application/pdf' }));
    popup.addEventListener('load', () => { try { popup.focus(); popup.print(); } catch { /* The phone PDF viewer provides its own print action. */ } }, { once: true });
    popup.location.href = url;
    const timer = window.setInterval(() => { if (popup.closed) { URL.revokeObjectURL(url); window.clearInterval(timer); } }, 2000);
  } catch (error) { popup.close(); throw error; }
}
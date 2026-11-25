import type { ExportFile } from '../integrations/books/types';

/** Browser side effects the store needs, kept out of the app layer so it stays testable. */
export const browserPlatform = {
  openUrl(url: string) { window.open(url, '_blank', 'noopener'); },
  download(file: ExportFile) {
    const blob = new Blob([file.content], { type: `${file.mimeType};charset=utf-8` });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = file.filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  },
  wait: (ms: number) => new Promise<void>(r => setTimeout(r, ms)),
};

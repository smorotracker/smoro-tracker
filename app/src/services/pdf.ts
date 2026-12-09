import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

export type PdfResult = 'shared' | 'printing' | 'failed';

/** Turn a page into a PDF and open the share sheet (save to Files, email, message). */
export async function sharePdf(html: string, title: string): Promise<PdfResult> {
  if (Platform.OS === 'web') return printOnWeb(html);
  try {
    const { uri } = await Print.printToFileAsync({ html });
    if (!(await Sharing.isAvailableAsync())) {
      await Print.printAsync({ uri });
      return 'printing';
    }
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: title });
    return 'shared';
  } catch {
    return 'failed';
  }
}

/** Web preview: print the page from a hidden frame ("Save as PDF" in the print box). */
function printOnWeb(html: string): PdfResult {
  try {
    const doc = (globalThis as { document?: Document }).document;
    if (!doc) return 'failed';
    const frame = doc.createElement('iframe');
    frame.style.position = 'fixed';
    frame.style.width = '0';
    frame.style.height = '0';
    frame.style.border = '0';
    frame.srcdoc = html;
    frame.onload = () => {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
      setTimeout(() => frame.remove(), 60_000);
    };
    doc.body.appendChild(frame);
    return 'printing';
  } catch {
    return 'failed';
  }
}

import { taxPack, taxPackHtml } from '../engine/taxpack';
import { fyStart } from '../engine/totals';
import { loadRange } from './days';
import { PdfResult, sharePdf } from './pdf';
import { Settings } from './store';

/** Load this financial year and share the tax time pack as a PDF. */
export async function shareTaxPack(settings: Settings, today: string): Promise<PdfResult> {
  const days = await loadRange(settings, fyStart(today), today);
  return sharePdf(taxPackHtml(taxPack(days, today), settings.profileName), 'Tax time pack');
}

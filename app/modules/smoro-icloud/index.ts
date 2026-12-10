// JS side of the iCloud backup. Null on web and in tests (no native module).
import { requireOptionalNativeModule } from 'expo';

export type CloudInfo = { available: boolean; exists: boolean; modified?: number | null; bytes?: number | null };

type Native = {
  info(): Promise<CloudInfo>;
  write(text: string): Promise<number>;
  read(): Promise<string | null>;
};

export const cloud = requireOptionalNativeModule<Native>('SmoroICloud');

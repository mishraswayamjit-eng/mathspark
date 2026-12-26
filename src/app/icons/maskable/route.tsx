import { appIconResponse } from '../appIconImage';

// GET /icons/maskable: the 512x512 maskable icon named in public/manifest.json
// (full-bleed background, artwork inside the safe zone).
export function GET() {
  return appIconResponse(512, true);
}

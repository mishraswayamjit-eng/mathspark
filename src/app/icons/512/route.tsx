import { appIconResponse } from '../appIconImage';

// GET /icons/512: the 512x512 "any" icon named in public/manifest.json.
export function GET() {
  return appIconResponse(512, false);
}

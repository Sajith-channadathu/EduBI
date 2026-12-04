// Which environment this build runs in.
//   static: the Bluehost test site and the preview. No server, no database: admin changes
//           stay in the browser tab. Built with EDUBI_TARGET=static (the default).
//   local:  the full application on the editor's laptop (Next.js server + PostgreSQL).
//           Admin changes, approvals and imports are saved to the database.
export type Mode = 'static' | 'local';
export const MODE: Mode = process.env.NEXT_PUBLIC_EDUBI_MODE === 'local' ? 'local' : 'static';
export const IS_LOCAL = MODE === 'local';
/** The same full application, hosted on a server (Railway, Docker, VPS) instead of the laptop. Built with EDUBI_HOSTED=yes. */
export const IS_HOSTED = IS_LOCAL && process.env.NEXT_PUBLIC_EDUBI_HOSTED === 'yes';

/** Paid APIs (Claude, Brave, Tavily) stay off until the owner approves them. Never true in a static build. */
export const PAID_APIS_ENABLED = IS_LOCAL && process.env.NEXT_PUBLIC_EDUBI_PAID_APIS === 'approved';

export const MODE_LABEL: Record<Mode, string> = {
  static: 'Static test site: demonstration mode. Changes stay in this browser tab and are not saved.',
  local: 'Local application: changes are saved to the PostgreSQL database on this computer.',
};

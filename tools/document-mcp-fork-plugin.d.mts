import type { Plugin } from 'vite'
export declare function excludeBuiltInAi(
  source: string,
  id: string,
): { code: string; map: null } | null
export declare function documentMcpForkPlugin(): Plugin

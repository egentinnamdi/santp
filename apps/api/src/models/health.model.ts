import { query } from "../config/db.js";

export interface DatabaseHealth {
  connected: boolean;
  database: string;
  serverTime: string;
  latencyMs: number;
}

export const HealthModel = {
  async checkDatabase(): Promise<DatabaseHealth> {
    const start = performance.now();
    const result = await query<{ current_database: string; now: Date }>(
      "SELECT current_database(), NOW() AS now"
    );
    const latencyMs = Math.round(performance.now() - start);
    const row = result.rows[0];

    return {
      connected: true,
      database: row.current_database,
      serverTime: row.now.toISOString(),
      latencyMs,
    };
  },
};

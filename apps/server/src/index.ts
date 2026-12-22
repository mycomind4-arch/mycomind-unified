import { serve } from '@hono/node-server';
import { app } from './app';
import { stopAllPreviews } from './preview-manager';
import { closePluginConnections, initializePlugins } from './plugin-manager';
import { deliverDueScheduledTasks } from './scheduler';
const port = Number(process.env.PORT || 4326);
serve({ fetch: app.fetch, hostname: '127.0.0.1', port });
console.log(`MycoMind API listening at http://127.0.0.1:${port}`);
// Poll persisted tasks after startup and once per second. The SQLite transaction
// makes delivery idempotent across restarts and overlapping polls.
void deliverDueScheduledTasks();
const schedulerTimer = setInterval(() => { try { deliverDueScheduledTasks(); } catch (error) { console.warn('[scheduler] Delivery poll failed:', error); } }, 1000);
schedulerTimer.unref();
void initializePlugins().catch(error => console.warn('[plugins] Startup restore failed:', error));
const shutdown = () => { clearInterval(schedulerTimer); stopAllPreviews(); void closePluginConnections().finally(() => process.exit(0)); };
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);

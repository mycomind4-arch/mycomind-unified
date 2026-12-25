import { serve } from '@hono/node-server';
import { app } from './app';
import { stopAllPreviews } from './preview-manager';
import { closePluginConnections, initializePlugins } from './plugin-manager';
import { deliverDueScheduledTasks } from './scheduler';
import { runAgentHeartbeat } from './agent-heartbeat';
import { recoverInterruptedBusinessOperatorCycles, runDueBusinessOperatorCycle } from './business-operator';
const port = Number(process.env.PORT || 4326);
serve({ fetch: app.fetch, hostname: '127.0.0.1', port });
console.log(`MycoMind API listening at http://127.0.0.1:${port}`);
// Poll persisted tasks after startup and once per second. The SQLite transaction
// makes delivery idempotent across restarts and overlapping polls.
void deliverDueScheduledTasks();
try { runAgentHeartbeat(); } catch (error) { console.warn('[agent-heartbeat] Startup check failed:', error); }
try { recoverInterruptedBusinessOperatorCycles(); } catch (error) { console.warn('[business-operator] Recovery failed:', error); }
void runDueBusinessOperatorCycle().catch(error => console.warn('[business-operator] Startup schedule check failed:', error));
const heartbeatTimer = setInterval(() => { try { runAgentHeartbeat(); } catch (error) { console.warn('[agent-heartbeat] Check failed:', error); } }, 15 * 60 * 1000);
heartbeatTimer.unref();
const schedulerTimer = setInterval(() => { try { deliverDueScheduledTasks(); } catch (error) { console.warn('[scheduler] Delivery poll failed:', error); } }, 1000);
const businessOperatorTimer = setInterval(() => { void runDueBusinessOperatorCycle().catch(error => console.warn('[business-operator] Scheduled cycle check failed:', error)); }, 60 * 1000);
businessOperatorTimer.unref();
schedulerTimer.unref();
void initializePlugins().catch(error => console.warn('[plugins] Startup restore failed:', error));
const shutdown = () => { clearInterval(schedulerTimer); clearInterval(heartbeatTimer); clearInterval(businessOperatorTimer); stopAllPreviews(); void closePluginConnections().finally(() => process.exit(0)); };
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);

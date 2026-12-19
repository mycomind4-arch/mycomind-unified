import { composeWorkflow } from "./workflow-factory.js";
export class WorkflowRegistry {
    manifests = new Map();
    register(manifest) {
        if (this.manifests.has(manifest.id))
            throw new Error(`Duplicate workflow registration: ${manifest.id}`);
        this.manifests.set(manifest.id, manifest);
    }
    upsert(manifest) {
        this.manifests.set(manifest.id, manifest);
    }
    get(id) {
        return this.manifests.get(id);
    }
    list() {
        return [...this.manifests.values()];
    }
    compose(id) {
        const manifest = this.get(id);
        if (!manifest)
            throw new Error(`Unknown workflow: ${id}`);
        return composeWorkflow(manifest);
    }
    byMaturity(maturity) {
        return this.list().filter((manifest) => manifest.maturity === maturity);
    }
    executable() {
        return this.list().filter((manifest) => ["executable", "gold", "production-verified"].includes(manifest.maturity));
    }
    productionVerified() {
        return this.byMaturity("production-verified");
    }
    assertNoDuplicateRoutes() {
        const routes = new Map();
        for (const manifest of this.list()) {
            const existing = routes.get(manifest.route);
            if (existing && existing !== manifest.id)
                throw new Error(`Duplicate workflow route ${manifest.route}: ${existing} and ${manifest.id}`);
            routes.set(manifest.route, manifest.id);
        }
    }
}
export const workflowRegistry = new WorkflowRegistry();

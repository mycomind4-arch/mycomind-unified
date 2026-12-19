import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@mycomind/ui-components";
import { createFileRoute, Link } from "@tanstack/react-router";
import { appConfig } from "../app-config";

export const Route = createFileRoute("/")({
  component: HomePage,
});

function HomePage() {
  return (
    <main className="page">
      <p className="eyebrow">MYCOMIND STARTER</p>
      <h1>{appConfig.name}</h1>
      <p>{appConfig.description}</p>

      <Card className="starter-card">
        <CardHeader>
          <div className="starter-card__heading">
            <CardTitle>Shared UI component library</CardTitle>
            <Badge tone="success">Connected</Badge>
          </div>
        </CardHeader>
        <CardContent>
          <p>
            This app is using the versioned MyComind UI package for its
            cards, badges, and design tokens.
          </p>
        </CardContent>
      </Card>

      <Card className="starter-card">
        <CardHeader>
          <div className="starter-card__heading">
            <CardTitle>Platform foundation engines</CardTitle>
            <Badge tone="success">5 engines ready</Badge>
          </div>
        </CardHeader>
        <CardContent>
          <p>
            Backend foundation, universal forms, search and knowledge,
            notifications, and observability are installed as reusable local
            packages. Run the integration smoke test to see them working together.
          </p>
          <Link
            to="/foundations"
            className="ui-button ui-button--primary ui-button--md"
          >
            Open foundation lab
          </Link>
        </CardContent>
      </Card>

      <Card className="starter-card">
        <CardHeader>
          <div className="starter-card__heading">
            <CardTitle>Legal intelligence and evidence</CardTitle>
            <Badge tone="success">Connected</Badge>
          </div>
        </CardHeader>
        <CardContent>
          <p>
            Document security, source provenance, evidence evaluation, legal
            workflow manifests, and reusable case evidence components are
            connected in a local workbench.
          </p>
          <Link
            to="/legal-workbench"
            className="ui-button ui-button--primary ui-button--md"
          >
            Open legal workbench
          </Link>
        </CardContent>
      </Card>

      <Card className="starter-card">
        <CardHeader>
          <div className="starter-card__heading">
            <CardTitle>Document processing</CardTitle>
            <Badge tone="success">PDF engine ready</Badge>
          </div>
        </CardHeader>
        <CardContent>
          <p>
            Open the standalone PDF tools to inspect a document locally in
            your browser. Files are not uploaded to a server.
          </p>
          <Link
            to="/pdf"
            className="ui-button ui-button--primary ui-button--md"
          >
            Open PDF tools
          </Link>
        </CardContent>
      </Card>

      <section className="status" aria-label="Starter status">
        <span className="status-dot" />
        <span>TanStack Start application shell loaded</span>
      </section>
    </main>
  );
}

import { Alert, Badge, Button, Card, CardContent, CardHeader, CardTitle, TextField } from "@mycomind/ui-components";

export function ExamplePanel() {
  return <main className="ui-root" style={{ display: "grid", gap: 16, maxWidth: 560 }}>
    <Alert tone="success" title="Workspace ready">Your project is ready for review.</Alert>
    <Card><CardHeader><Badge tone="info">Draft</Badge><CardTitle>Project details</CardTitle></CardHeader>
      <CardContent style={{ display: "grid", gap: 14 }}>
        <TextField label="Project name" placeholder="Enter a name" />
        <Button>Save changes</Button>
      </CardContent>
    </Card>
  </main>;
}

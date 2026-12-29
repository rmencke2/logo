import { CheckForm } from './check-form.tsx';

export default function Home() {
  return (
    <>
      <h1>Will your WebMCP tools work in Chrome 162?</h1>
      <p className="lead">Chrome 162 is planned to launch WebMCP with a new API, <code>window.toolManager</code>. Enter a page that registers tools to see whether they still register, and what to change if they don’t.</p>
      <CheckForm />
      <p className="muted">The check opens the page once or twice in Chrome and reads its scripts. It never runs a tool, submits a form or signs in.</p>
    </>
  );
}

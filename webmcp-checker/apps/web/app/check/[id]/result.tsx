'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api, type CheckResult, type Evidence, type Finding, type HistoryEntry, type Job, type ModeResult } from '../../../lib/api.ts';

const MODES = [['chrome162', 'Chrome 162'], ['spec', 'Spec draft']] as const;

export function Result({ id }: { id: string }) {
  const [job, setJob] = useState<Job | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let live = true;
    let failures = 0;
    const poll = async () => {
      try {
        const next = await api<Job>(`/check/${encodeURIComponent(id)}`);
        if (!live) return;
        failures = 0;
        setJob(next);
        if (next.status === 'queued' || next.status === 'running') timer = setTimeout(poll, 1500);
      } catch (e) {
        if (!live) return;
        if (++failures < 4) timer = setTimeout(poll, 3000); else setError((e as Error).message);
      }
    };
    void poll();
    return () => { live = false; clearTimeout(timer); };
  }, [id]);

  if (error) return <Problem title="This result could not be loaded" text={error} />;
  if (!job || job.status === 'queued' || job.status === 'running') {
    return <div role="status"><h1>Checking{job ? ` ${job.host}` : ''}…</h1><p>{job?.status === 'queued' ? 'Waiting for other checks to finish.' : 'Loading the page and reading its scripts. This usually takes under a minute.'}</p></div>;
  }
  if (job.status === 'failed' || !job.result) return <Problem title={`${job.host} could not be checked`} text={job.error ?? 'The check failed.'} />;
  return <Report r={job.result} />;
}

function Problem({ title, text }: { title: string; text: string }) {
  return <><h1>{title}</h1><p>{text}</p><p><Link href="/">Check another page</Link></p></>;
}

function Report({ r }: { r: CheckResult }) {
  const chrome = r.modes.chrome162;
  const ids = [...new Set(MODES.flatMap(([m]) => r.modes[m]?.findings.map((f) => f.id) ?? []))];
  return (
    <>
      <p className="muted break">{r.url}</p>
      <h1>{chrome?.verdictLabel}</h1>
      <p className="lead">{chrome?.summary}</p>
      {chrome?.verdict !== 'none' && (
        <>
          <dl className="facts">
            <div><dt>Readiness score</dt><dd>{chrome?.score} <small>of 100</small></dd></div>
            <div><dt>Ready for Chrome 166</dt><dd>{r.m166.ready === null ? 'Unknown' : r.m166.ready ? 'Yes' : 'No'}</dd></div>
            <div><dt>Tools registered</dt><dd>{r.toolCount ?? 'Not run'}{r.legacyToolCount !== null && r.legacyToolCount !== r.toolCount && <small> ({r.legacyToolCount} with the old API)</small>}</dd></div>
          </dl>
          <p>{r.m166.reason}</p>
          <h2>Chrome and the spec disagree</h2>
          <p>Chrome 162 reads options such as <code>signal</code> from the first argument of <code>registerTool()</code>. The spec draft puts them in the second. This is how the page does against each.</p>
          <div className="scroll"><table>
            <thead><tr><th scope="col">Finding</th>{MODES.map(([, n]) => <th scope="col" key={n}>{n}</th>)}</tr></thead>
            <tbody>
              <tr><th scope="row">Result</th>{MODES.map(([m]) => <td key={m}>{r.modes[m]?.verdictLabel} ({r.modes[m]?.score})</td>)}</tr>
              {ids.map((id) => {
                const any = MODES.map(([m]) => r.modes[m]?.findings.find((f) => f.id === id)).find(Boolean);
                return <tr key={id}><th scope="row"><a href={`#${id}`}>{any?.title}</a></th>{MODES.map(([m]) => { const f = r.modes[m]?.findings.find((x) => x.id === id); return <td key={m}>{f ? <Severity s={f.severity} /> : 'No issue'}</td>; })}</tr>;
              })}
            </tbody>
          </table></div>
          {ids.length > 0 && <h2>Findings and fixes</h2>}
          {ids.map((id) => <Item key={id} f={MODES.map(([m]) => r.modes[m]?.findings.find((f) => f.id === id)).find(Boolean)!} modes={MODES.filter(([m]) => r.modes[m]?.findings.some((f) => f.id === id)).map(([, n]) => n)} />)}
          {chrome && <Score m={chrome} />}
        </>
      )}
      {r.tools.length > 0 && <><h2>Tools Chrome registered</h2><ul className="tools">{r.tools.map((t) => <li key={t.name}><code>{t.name}</code> {t.agentVisible ? t.description : <em>Not visible to agents</em>}</li>)}</ul></>}
      <History url={r.url} />
      <Badge url={r.url} />
      <h2>About this check</h2>
      <p>Checked {new Date(r.checkedAt).toLocaleString()} with {r.chromeVersion ? `Chrome ${r.chromeVersion}` : 'code analysis only'}. The ruleset was verified on {r.ruleset.verifiedAt}.</p>
      {r.notes.length > 0 && <ul>{r.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
      <p><Link href="/">Check another page</Link></p>
    </>
  );
}

const Severity = ({ s }: { s: Finding['severity'] }) => <span className={`tag ${s}`}>{{ error: 'Error', warning: 'Warning', info: 'Note' }[s]}</span>;

function Item({ f, modes }: { f: Finding; modes: string[] }) {
  return (
    <section id={f.id} className="finding">
      <h3>{f.title}</h3>
      <p className="muted"><Severity s={f.severity} /> {modes.join(' and ')}, {f.confidence} confidence</p>
      <p>{f.explanation}</p>
      <p><strong>Fix:</strong> {f.fix}</p>
      <pre tabIndex={0}><code>{f.example}</code></pre>
      {f.evidence.length > 0 && <details><summary>Where we saw this ({f.occurrences})</summary><ul className="evidence">{f.evidence.map((e, i) => <li key={i}><Place e={e} /></li>)}</ul></details>}
    </section>
  );
}

function Place({ e }: { e: Evidence }) {
  return (
    <>
      <span className="break">{e.kind === 'runtime' ? 'In the browser' : `${e.file}${e.line ? `, line ${e.line}` : ''}${e.offset !== undefined ? `, offset ${e.offset}` : ''}`}</span>
      {e.note && <div>{e.note}</div>}
      {e.snippet && <pre tabIndex={0}><code>{e.snippet}</code></pre>}
    </>
  );
}

function Score({ m }: { m: ModeResult }) {
  return <details><summary>How the score was calculated</summary><ul>{m.scoreBreakdown.map((l, i) => <li key={i}><code>{l.points}</code> {l.reason}</li>)}</ul><p>Each problem takes off points once. Less certain findings take off fewer.</p></details>;
}

function History({ url }: { url: string }) {
  const [rows, setRows] = useState<HistoryEntry[]>([]);
  useEffect(() => { api<{ history: HistoryEntry[] }>(`/history?url=${encodeURIComponent(url)}`).then((h) => setRows(h.history), () => {}); }, [url]);
  if (rows.length < 2) return null;
  return (
    <>
      <h2>Earlier checks</h2>
      <div className="scroll"><table>
        <thead><tr><th scope="col">Checked</th><th scope="col">Result</th><th scope="col">Tools</th><th scope="col">What changed</th></tr></thead>
        <tbody>{rows.map((h) => <tr key={h.id}><td><Link href={`/check/${h.id}`}>{new Date(h.checkedAt).toLocaleString()}</Link></td><td>{h.verdict}</td><td>{h.toolCount ?? '–'}</td><td>{[h.removed.length && `Gone: ${h.removed.join(', ')}`, h.added.length && `New: ${h.added.join(', ')}`].filter(Boolean).join('. ') || 'No change'}</td></tr>)}</tbody>
      </table></div>
    </>
  );
}

function Badge({ url }: { url: string }) {
  const [origin, setOrigin] = useState('');
  const [copied, setCopied] = useState(false);
  useEffect(() => setOrigin(window.location.origin), []);
  const path = `/api/badge.svg?url=${encodeURIComponent(url)}`;
  const snippet = `<a href="${origin}/"><img src="${origin}${path}" alt="WebMCP in Chrome 162, checked by Influzer" height="22"></a>`;
  return (
    <>
      <h2>Add a badge to your site</h2>
      <p>The badge shows the latest result for this page and its date.</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <p><img src={path} alt="Current badge for this page" height={22} /></p>
      <pre tabIndex={0}><code>{snippet}</code></pre>
      <button type="button" className="quiet" onClick={() => void navigator.clipboard.writeText(snippet).then(() => setCopied(true), () => setCopied(false))}>{copied ? 'Copied' : 'Copy code'}</button>
    </>
  );
}

'use client';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { api } from '../lib/api.ts';

export function CheckForm() {
  const router = useRouter();
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { id } = await api<{ id: string }>('/check', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url }) });
      router.push(`/check/${id}`);
    } catch (err) { setError((err as Error).message); setBusy(false); }
  }
  return (
    <form onSubmit={submit} noValidate>
      <label htmlFor="url">Web address</label>
      <div className="row">
        <input id="url" name="url" type="text" inputMode="url" autoComplete="url" autoCapitalize="none" spellCheck={false} placeholder="example.com" value={url} onChange={(e) => setUrl(e.target.value)} aria-describedby={error ? 'url-error' : undefined} aria-invalid={error ? true : undefined} />
        <button type="submit" disabled={busy}>{busy ? 'Starting…' : 'Check site'}</button>
      </div>
      {error && <p id="url-error" className="problem" role="alert">{error}</p>}
    </form>
  );
}

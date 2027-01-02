import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import './style.css';

export const metadata: Metadata = {
  title: 'WebMCP Chrome 162 check | Influzer',
  description: 'Check whether the WebMCP tools on your site will register in Chrome 162.',
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header><Link href="/">Influzer WebMCP check</Link></header>
        <main>{children}</main>
        <footer>
          <p>Each result describes one page load at one point in time. The WebMCP spec and Chrome may both change before Chrome 162 ships.</p>
          <p>Influzer runs this check. It is not affiliated with or endorsed by Google. Chrome is a trademark of Google LLC.</p>
        </footer>
      </body>
    </html>
  );
}

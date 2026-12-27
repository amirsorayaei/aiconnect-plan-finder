import type { Metadata } from 'next';
import { Schibsted_Grotesk } from 'next/font/google';
import type { ReactNode } from 'react';
import '@tensorpass/aiconnect-react/styles.css';
import './globals.css';

const font = Schibsted_Grotesk({ subsets: ['latin'], variable: '--font-page' });

export const metadata: Metadata = {
  title: 'Acme Webhooks pricing',
  description: 'Find the cheapest plan for your volume, or ask your own AI to do it.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={font.variable} data-aic-theme="auto">
      <head>
        <link rel="mcp" href="/mcp/server-card" />
      </head>
      <body>{children}</body>
    </html>
  );
}

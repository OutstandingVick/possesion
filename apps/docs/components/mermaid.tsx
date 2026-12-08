'use client';
import { useEffect, useId, useState } from 'react';

/** Renders a mermaid diagram in the Possession palette. Usage in MDX: <Mermaid chart={`graph LR; A-->B`} /> */
export function Mermaid({ chart }: { chart: string }) {
  const id = `m${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const [svg, setSvg] = useState('');
  useEffect(() => {
    let alive = true;
    void import('mermaid').then(async ({ default: mermaid }) => {
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: 'strict',
        theme: 'base',
        fontFamily: 'ui-monospace, SF Mono, Menlo, monospace',
        themeVariables: {
          darkMode: true,
          background: '#08070b',
          primaryColor: '#1d1430',
          primaryBorderColor: '#6331d8',
          primaryTextColor: '#ece9f5',
          secondaryColor: '#15121d',
          tertiaryColor: '#100d17',
          lineColor: '#a68cf5',
          textColor: '#ece9f5',
          clusterBkg: '#100d17',
          clusterBorder: '#3b1b8f',
          noteBkgColor: '#f2ff49',
          noteTextColor: '#08070b',
          actorBkg: '#1d1430',
          actorBorder: '#6331d8',
          actorTextColor: '#ece9f5',
          signalColor: '#a68cf5',
          signalTextColor: '#ece9f5',
        },
      });
      const { svg } = await mermaid.render(id, chart);
      if (alive) setSvg(svg);
    });
    return () => {
      alive = false;
    };
  }, [chart, id]);
  return (
    <div
      className="mermaid not-prose my-6 overflow-x-auto rounded-xl border border-fd-border bg-fd-card p-4"
      role="img"
      aria-label="Diagram"
      dangerouslySetInnerHTML={{ __html: svg || '<p style="opacity:.6;font-family:monospace">Loading diagram…</p>' }}
    />
  );
}

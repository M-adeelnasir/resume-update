'use client';

import { diffLines } from 'diff';

export default function DiffView({ before, after }: { before: string; after: string }) {
  const parts = diffLines(before || '', after || '');
  return (
    <pre className="font-mono text-xs whitespace-pre-wrap bg-white border border-gray-200 rounded p-3 overflow-auto">
      {parts.map((p, i) => {
        const cls = p.added
          ? 'bg-green-50 text-green-900'
          : p.removed
            ? 'bg-red-50 text-red-900 line-through'
            : '';
        return (
          <span key={i} className={cls}>
            {p.value}
          </span>
        );
      })}
    </pre>
  );
}

import React, { useEffect, useRef, useState } from 'react';
import mermaid from 'mermaid';
import { Network, Check, Copy } from 'lucide-react';

mermaid.initialize({
  startOnLoad: false,
  theme: 'neutral',
  securityLevel: 'loose',
  flowchart: { curve: 'basis', htmlLabels: true }
});

export default function DiagramRenderer({ diagram, id = 'diag' }) {
  const containerRef = useRef(null);
  const [svgContent, setSvgContent] = useState('');
  const [copied, setCopied] = useState(false);
  const [renderError, setRenderError] = useState(false);

  useEffect(() => {
    let isMounted = true;
    async function renderDiagram() {
      if (!diagram || !diagram.code) return;
      try {
        setRenderError(false);
        const cleanCode = diagram.code.trim();
        const uniqueId = `mermaid-${id}-${Math.floor(Math.random() * 100000)}`;
        const { svg } = await mermaid.render(uniqueId, cleanCode);
        if (isMounted) {
          setSvgContent(svg);
        }
      } catch (err) {
        console.warn('Mermaid rendering failed, using fallback display:', err);
        if (isMounted) {
          setRenderError(true);
        }
      }
    }
    renderDiagram();
    return () => {
      isMounted = false;
    };
  }, [diagram, id]);

  const handleCopy = () => {
    if (!diagram?.code) return;
    navigator.clipboard.writeText(diagram.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!diagram) return null;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm overflow-hidden my-4">
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            <Network className="w-4 h-4" />
          </div>
          <div>
            <h4 className="font-semibold text-slate-900 dark:text-slate-100 text-sm md:text-base">
              {diagram.title || 'Concept Diagram'}
            </h4>
            {diagram.explanation && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {diagram.explanation}
              </p>
            )}
          </div>
        </div>
        <button
          onClick={handleCopy}
          className="text-xs flex items-center space-x-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors"
          title="Copy diagram code"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>

      <div className="mt-4 flex justify-center items-center overflow-x-auto min-h-[140px] p-2 bg-slate-50/50 dark:bg-slate-950/50 rounded-xl">
        {!renderError && svgContent ? (
          <div
            ref={containerRef}
            className="w-full flex justify-center [&>svg]:max-w-full [&>svg]:h-auto"
            dangerouslySetInnerHTML={{ __html: svgContent }}
          />
        ) : (
          <div className="w-full text-left font-mono text-xs p-3 bg-slate-900 text-slate-200 rounded-lg overflow-x-auto">
            <pre className="whitespace-pre-wrap">{diagram.code}</pre>
          </div>
        )}
      </div>
    </div>
  );
}

import { useEffect, useState, type ReactNode } from 'react';
import {
  PanelLeftClose,
  PanelLeftOpen,
  BookMarked,
  ListTree,
  Highlighter,
  NotebookPen,
  Settings2,
} from 'lucide-react';

const icons = {
  Contents: ListTree,
  Highlights: Highlighter,
  Notes: NotebookPen,
  Review: BookMarked,
  Models: Settings2,
};
export type Panel = keyof typeof icons;

export function Workspace({
  panels,
  panel,
  setPanel,
  children,
  clear,
}: {
  panels: Record<Panel, ReactNode>;
  panel: Panel;
  setPanel: (name: Panel) => void;
  children: ReactNode[];
  clear: ReactNode;
}) {
  const [sidebar, setSidebar] = useState(19);
  const [split, setSplit] = useState(52);
  const [collapsed, collapse] = useState(false);
  const [width, setWidth] = useState(window.innerWidth);
  useEffect(() => {
    const resize = () => setWidth(innerWidth);
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);
  const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(v, max));
  const sideMax = Math.max(210, Math.min(width * 0.32, width - 740));
  const side = collapsed ? 44 : clamp((width * sidebar) / 100, 210, sideMax);
  const remaining = width - side - 16;
  const left = clamp((remaining * split) / 100, 365, remaining - 330);
  function divider(first: boolean) {
    const min = first ? 210 : 365,
      max = first ? sideMax : remaining - 330,
      value = first ? side : left;
    const move = (n: number) =>
      first
        ? setSidebar((100 * clamp(n, min, max)) / width)
        : setSplit((100 * clamp(n, min, max)) / remaining);
    return (
      <div
        className="splitter"
        role="separator"
        aria-orientation="vertical"
        aria-label={first ? 'Resize sidebar' : 'Resize reader and chat'}
        title="Drag or use left and right arrows"
        tabIndex={first && collapsed ? -1 : 0}
        aria-valuemin={min}
        aria-valuemax={Math.round(Math.max(max, min))}
        aria-valuenow={Math.round(value)}
        onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId))
            move(e.clientX - (first ? 4 : side + 12));
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault();
            move(value + (e.key === 'ArrowLeft' ? -24 : 24));
          }
        }}
      />
    );
  }
  return (
    <main
      className={'study' + (collapsed ? ' folded' : '')}
      style={{ gridTemplateColumns: side + 'px 8px ' + left + 'px 8px minmax(0,1fr)' }}
    >
      <aside className="library" aria-label="Study sidebar">
        <nav aria-label="Study tools">
          <button
            className="fold"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={() => collapse(!collapsed)}
          >
            {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
          {(Object.keys(icons) as Panel[]).map((name) => {
            const Icon = icons[name];
            return (
              <button
                key={name}
                aria-label={name}
                title={name}
                aria-pressed={name === panel}
                onClick={() => {
                  setPanel(name);
                  collapse(false);
                }}
              >
                <Icon size={16} />
                <span>{name}</span>
              </button>
            );
          })}
        </nav>
        {(Object.keys(icons) as Panel[]).map((name) => (
          <div className="library-body" key={name} hidden={panel !== name}>
            {panels[name]}
          </div>
        ))}
        <div className="library-foot">{clear}</div>
      </aside>
      {divider(true)}
      {children[0]}
      {divider(false)}
      <section className="conversation" aria-label="Tutor conversation">
        {children[1]}
      </section>
    </main>
  );
}

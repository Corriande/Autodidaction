import { Fragment, useRef, useState, type CSSProperties } from 'react';
import type { Highlight, Region } from '../domain';
import { rectangleFromDrag, type Point } from '../reader/coordinates';
const position = (r: Region): CSSProperties => ({
  left: `${r.x * 100}%`,
  top: `${r.y * 100}%`,
  width: `${r.width * 100}%`,
  height: `${r.height * 100}%`,
});
export function HighlightLayer({
  highlights,
  drawing,
  onCreate,
  onSelect,
}: {
  highlights: Highlight[];
  drawing: boolean;
  onCreate: (region: Region) => void;
  onSelect: (id: string) => void;
}) {
  const start = useRef<Point | undefined>(undefined);
  const [preview, setPreview] = useState<Region | null>(null);
  return (
    <>
      {highlights.map((h) => (
        <Fragment key={h.id}>
          <div
            className="highlight-overlay"
            data-highlight-id={h.id}
            aria-hidden="true"
            style={position(h.region)}
          />
          <button
            className="highlight-handle"
            aria-label={`Inspect highlight on page ${h.pageNumber}`}
            style={{
              left: `${(h.region.x + h.region.width) * 100}%`,
              top: `${h.region.y * 100}%`,
            }}
            onClick={() => onSelect(h.id)}
          >
            ↗
          </button>
        </Fragment>
      ))}
      {drawing && (
        <div
          className="highlight-interaction"
          aria-label="Draw a rectangular highlight"
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.preventDefault();
            window.getSelection()?.removeAllRanges();
            start.current = { x: e.clientX, y: e.clientY };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (start.current)
              setPreview(
                rectangleFromDrag(
                  start.current,
                  { x: e.clientX, y: e.clientY },
                  e.currentTarget.getBoundingClientRect(),
                ),
              );
          }}
          onPointerUp={(e) => {
            if (!start.current) return;
            const region = rectangleFromDrag(
              start.current,
              { x: e.clientX, y: e.clientY },
              e.currentTarget.getBoundingClientRect(),
            );
            start.current = undefined;
            setPreview(null);
            if (e.currentTarget.hasPointerCapture(e.pointerId))
              e.currentTarget.releasePointerCapture(e.pointerId);
            if (region) onCreate(region);
          }}
          onPointerCancel={() => {
            start.current = undefined;
            setPreview(null);
          }}
        >
          {preview && <div className="highlight-preview" style={position(preview)} />}
        </div>
      )}
    </>
  );
}

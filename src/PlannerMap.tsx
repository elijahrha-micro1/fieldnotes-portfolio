import { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize, Minus, Plus } from 'lucide-react';
import { westernStates } from './westernStates';
import { regionColor } from './plannerRegionColors';
import type { PlannerEvent } from './EventPlanner';

const radians = Math.PI / 180;
const mercator = (latitude: number) => Math.log(Math.tan(Math.PI / 4 + latitude * radians / 2)) / radians;
const defaultView = { latitude: 42.4, longitude: -113.9, zoom: 1 };
const crossBorderView = { latitude: 48.1, longitude: -115.8, zoom: 0.85 };
type View = typeof defaultView;

export default function PlannerMap({ events, stayRegions, active, color, onSelect }: {
  events: PlannerEvent[];
  stayRegions: ReadonlySet<string>;
  active: string | undefined;
  color: (event: PlannerEvent) => string;
  onSelect: (id: string) => void;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number; view: View } | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const hasCrossBorderPlans = stayRegions.has('BC') || stayRegions.has('AB') ||
    events.some(event => event.state === 'BC' || event.state === 'AB');
  const homeView = hasCrossBorderPlans ? crossBorderView : defaultView;
  const [view, setView] = useState(homeView);
  useEffect(() => setView(homeView), [homeView]);

  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const scale = Math.min(size.width / 25, size.height / 24) * view.zoom;
  const project = (latitude: number, longitude: number) => [
    size.width / 2 + (longitude - view.longitude) * scale,
    size.height / 2 - (mercator(latitude) - mercator(view.latitude)) * scale,
  ];

  useEffect(() => {
    const canvas = surface.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !size.width || !size.height) return;
    const pixelRatio = window.devicePixelRatio || 1;
    canvas.width = size.width * pixelRatio;
    canvas.height = size.height * pixelRatio;
    ctx.scale(pixelRatio, pixelRatio);
    ctx.fillStyle = '#dfe9e4';
    ctx.fillRect(0, 0, size.width, size.height);

    ctx.strokeStyle = '#d1ddd6';
    ctx.lineWidth = 1;
    for (let lon = -132; lon <= -90; lon += 4) {
      const [x] = project(42, lon);
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, size.height);
      ctx.stroke();
    }
    for (let lat = 28; lat <= 56; lat += 4) {
      const [, y] = project(lat, -113);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size.width, y);
      ctx.stroke();
    }
    for (const state of westernStates) {
      const [ink, fill] = stayRegions.has(state.label) ? regionColor(state.label) : ['#adbca9', '#eef0df'];
      ctx.fillStyle = fill;
      ctx.strokeStyle = ink;
      for (const ring of state.rings) {
        ctx.beginPath();
        ring.forEach(([longitude, latitude], index) => {
          const [x,y] = project(latitude, longitude);
          if (index === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.font = '600 10px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const { label, center: [longitude, latitude] } of westernStates) {
      const [x,y] = project(latitude, longitude);
      ctx.fillStyle = stayRegions.has(label) ? regionColor(label)[0] : '#536759';
      ctx.fillText(label, x, y);
    }
  }, [view, size, stayRegions]);

  const sites = useMemo(() => {
    const grouped = new Map<string, PlannerEvent[]>();
    for (const event of events) {
      if (!event.coordinates) continue;
      const key = event.coordinates.join(',');
      const group = grouped.get(key) ?? [];
      group.push(event);
      grouped.set(key, group);
    }
    return [...grouped.values()];
  }, [events]);

  const pan = (from: View, x: number, y: number) => {
    if (!scale) return;
    const latitude = Math.atan(Math.sinh((mercator(from.latitude) + y / scale) * radians)) / radians;
    setView({ ...from, latitude: Math.min(57, Math.max(29, latitude)), longitude: Math.min(-97, Math.max(-129, from.longitude - x / scale)) });
  };
  const zoom = (amount: number) => setView(current => ({ ...current, zoom: Math.max(.75, Math.min(4, current.zoom * amount)) }));

  const staysLabel = stayRegions.size ? ` Confirmed lodging in ${[...stayRegions].sort().join(', ')}.` : '';
  return <div className="planner-map" ref={viewport} role="region" tabIndex={0} aria-label={`Event map.${staysLabel} Use the arrow keys to pan, or the buttons to zoom.`}
    onPointerDown={event => {
      if ((event.target as HTMLElement).closest('button')) return;
      drag.current = { x: event.clientX, y: event.clientY, view };
      event.currentTarget.setPointerCapture(event.pointerId);
    }}
    onPointerMove={event => {
      if (drag.current) pan(drag.current.view, event.clientX - drag.current.x, event.clientY - drag.current.y);
    }}
    onPointerUp={() => { drag.current = null; }}
    onPointerCancel={() => { drag.current = null; }}
    onLostPointerCapture={() => { drag.current = null; }}
    onKeyDown={event => {
      if (event.target !== event.currentTarget) return;
      const offsets: Record<string, [number, number]> = { ArrowLeft: [45,0], ArrowRight: [-45,0], ArrowUp: [0,45], ArrowDown: [0,-45] };
      if (!offsets[event.key]) return;
      event.preventDefault();
      pan(view, ...offsets[event.key]);
    }}>
    <canvas ref={surface} aria-hidden="true"/>
    {sites.map(group => {
      const selected = group.find(event => event.id === active);
      const event = selected ?? group[0];
      const [latitude,longitude] = event.coordinates!;
      const [x,y] = project(latitude, longitude);
      if (x < 16 || y < 16 || x > size.width - 16 || y > size.height - 16) return null;
      const next = group[selected ? (group.indexOf(selected) + 1) % group.length : 0];
      return <button type="button" className="planner-pin" key={event.coordinates!.join(',')}
        data-active={Boolean(selected)} style={{ left: x, top: y, background: color(event) }}
        aria-label={group.length === 1 ? event.title : `${group.length} events near ${event.location}. Show ${next.title}`}
        title={group.length === 1 ? event.title : `${group.length} events near ${event.location}`}
        onClick={() => onSelect(next.id)}>{group.length > 1 ? group.length : ''}</button>;
    })}
    <div className="planner-map-tools">
      <button type="button" onClick={() => zoom(1.35)} aria-label="Zoom in"><Plus size={17}/></button>
      <button type="button" onClick={() => zoom(1 / 1.35)} aria-label="Zoom out"><Minus size={17}/></button>
      <button type="button" onClick={() => setView(homeView)} aria-label="Reset map"><Maximize size={15}/></button>
    </div>
    <span className="planner-attribution">U.S. Census / Natural Earth · pins approximate</span>
  </div>;
}

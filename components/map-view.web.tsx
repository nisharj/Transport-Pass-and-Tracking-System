import { forwardRef, useImperativeHandle, useRef } from 'react';

// Keep the map document isolated. Only expose the controls used by Loop.
const bridge = `<script>
window.addEventListener('message', function(event) {
  if (event.source !== parent || typeof event.data !== 'string') return;
  const command = event.data;
  const route = command.match(/^focusBus\\('([A-Za-z0-9 -]+)'\\)/);
  if (route && window.focusBus) return window.focusBus(route[1]);
  if (!window.map) return;
  const center = command.match(/^map.setView\\(\\[([-0-9.]+),([-0-9.]+)\\]/);
  if (center) map.setView([Number(center[1]), Number(center[2])], 14);
  if (command.startsWith('map.zoomIn(')) map.zoomIn();
  if (command.startsWith('map.zoomOut(')) map.zoomOut();
  if (command.startsWith('map.dragging.')) {
    const method = command.includes('.disable()') ? 'disable' : 'enable';
    [map.dragging, map.touchZoom, map.scrollWheelZoom, map.doubleClickZoom].forEach(control => control[method]());
  }
});
</script>`;

type Controls = { injectJavaScript(command: string): void };
export const WebView = forwardRef<Controls, { source: { html: string } }>(
  function MapFrame({ source }, ref) {
    const frame = useRef<HTMLIFrameElement>(null);
    useImperativeHandle(ref, () => ({
      injectJavaScript(command) {
        frame.current?.contentWindow?.postMessage(command, '*');
      },
    }), []);
    return <iframe ref={frame} title="Bus route map" sandbox="allow-scripts"
      srcDoc={source.html.replace('</body>', bridge + '</body>')}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }} />;
  }
);

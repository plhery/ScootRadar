// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LATER, MAP_CODE_SCRIPT } from './mapCode';

describe('the script that asks for the map\'s code in its turn', () => {
  let arrive: (...files: string[]) => void;
  let watching: boolean;

  beforeEach(() => {
    watching = false;
    vi.stubGlobal('PerformanceObserver', class {
      constructor(callback: (list: { getEntries: () => { name: string }[] }) => void) {
        arrive = (...files) => {
          if (watching) callback({ getEntries: () => files.map(file => ({ name: new URL(file, location.href).href })) });
        };
      }
      observe() { watching = true; }
      disconnect() { watching = false; }
    });
    // Not as live elements, which jsdom would load.
    document.head.innerHTML = [
      ...['a', 'b', 'c', 'd', 'e'].map(name => `<script type="text/plain" src="/${name}.js"></script>`),
      // For browsers without modules: it never comes.
      '<script type="text/plain" src="/old.js" nomodule></script>',
      `<link rel="${LATER}" as="script" href="/start.js">`,
      `<link rel="${LATER}" as="script" href="/map.js">`,
      `<link rel="${LATER}" as="style" href="/map.css">`,
    ].join('');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    document.head.innerHTML = '';
    document.body.innerHTML = '';
  });

  const run = () => new Function(MAP_CODE_SCRIPT)();
  const asked = () => [...document.querySelectorAll('link[rel="preload"]')].map(link => link.getAttribute('href'));

  it('waits until three of the page\'s scripts are left', () => {
    run();
    arrive('/a.js', '/font.woff2', '/page.css');
    // The same file again, as for a preload and the tag that uses it.
    arrive('/a.js');
    expect(asked()).toEqual([]);
    // Next's own first script, at the end of the page, is asked for by its tag.
    document.body.innerHTML = '<script type="text/plain" src="/start.js"></script>';
    arrive('/b.js');
    expect(asked()).toEqual(['/map.js', '/map.css']);
    expect(watching).toBe(false);
  });

  it('asks at once where the scripts are all here, as on a second visit', () => {
    run();
    arrive('/a.js', '/b.js', '/c.js', '/d.js', '/e.js');
    expect(asked()).toContain('/map.js');
  });

  it('leaves it to the app where the browser can\'t tell what has come, or the page has nothing to ask for', () => {
    vi.stubGlobal('PerformanceObserver', undefined);
    expect(run).not.toThrow();
    expect(asked()).toEqual([]);
    vi.unstubAllGlobals();
    document.head.innerHTML = '';
    expect(run).not.toThrow();
  });
});

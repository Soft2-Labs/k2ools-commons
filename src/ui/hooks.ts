import { useEffect, useState } from 'react';
import type { Kube } from '../kube.ts';
import { type Resource, type ResourceType, type Selectors, watchResource } from '../watch.ts';

/**
 * Live list of namespaced objects, with the last error while the watch is failing; `loaded` turns
 * true once the first list has arrived. Pass no resource to watch nothing (hooks can't be called conditionally).
 */
export function useWatch<R extends Resource>(kube: Kube, resource: R | undefined, namespace: string, selectors: Selectors = {}) {
  const [state, setState] = useState<{ items: ResourceType[R][]; error?: string; loaded: boolean }>({ items: [], loaded: false });
  const key = JSON.stringify(selectors);
  useEffect(
    () => (resource ? watchResource(kube, resource, namespace, JSON.parse(key), (items, error) => setState({ items, error, loaded: true })) : undefined),
    [kube, resource, namespace, key],
  );
  return state;
}

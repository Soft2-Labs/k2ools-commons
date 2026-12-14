// k2ools-commons: what every k2ools tool shares. The terminal UI parts are in k2ools-commons/ui,
// so a command that never draws (completion, --help) doesn't load React and Ink.
export { type Kube, SetupError, connect, errorMessage, expandHome, isForbidden, kubeconfigSource } from './kube.ts';
export { type Kind, type Target, findTargets, parseQuery, podHealthy, podStatus, podTarget, selectorString, sortTargets } from './targets.ts';
export { type Where, connectionHelp } from './help.ts';
export { type CompletionSpec, completer, parseWords, reply } from './complete.ts';
export { spin } from './spinner.ts';
export { type Resource, type ResourceType, type Selectors, watchResource } from './watch.ts';
export { age, parseDuration } from './time.ts';

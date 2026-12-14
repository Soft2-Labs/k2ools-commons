# k2ools-commons

The shared code of **k2ools**, the Soft2Labs family of Kubernetes terminal tools:
[unklog](https://github.com/Soft2-Labs/unklog) and [kdiag](https://github.com/Soft2-Labs/kdiag).
Every tool connects, finds pods and completes the shell the same way because it all comes from here.

```sh
npm install k2ools-commons
```

## What's in it

| Export | |
| --- | --- |
| `connect`, `Kube` | connect like kubectl: `--kubeconfig`, `$KUBECONFIG`, `~/.kube/config`, then in-cluster; `--context` |
| `findTargets`, `parseQuery` | find pods, `deploy/<name>` or `sts/<name>` by part of their name, in one namespace or all you can read |
| `podStatus`, `podHealthy`, `sortTargets` | kubectl-style status, health, unhealthy first |
| `connectionHelp` | why the connection failed (credentials, plugin, DNS, TLS, RBAC) and how to choose another, for people |
| `completer` | bash and zsh completion of flags, namespaces, contexts and pod names, and the `kubectl <tool>` completion helpers |
| `watchResource` | a live list of pods, events, services, deployments or statefulsets that recovers from errors |
| `spin`, `age`, `parseDuration` | a start-up spinner, `5m` ages, `30s` durations |
| `k2ools-commons/ui`: `Picker`, `useWatch` | the Ink pod picker shown when a query matches several pods, and a React hook around `watchResource` |

React and Ink are peer dependencies, needed only for `k2ools-commons/ui`.

## Example

```ts
import { completer, connect, connectionHelp, findTargets } from 'k2ools-commons';

const completion = completer({ name: 'mytool', flags: ['--namespace', '--context', '--kubeconfig'] });
if (process.argv[2] === '__complete') process.stdout.write(await completion.completeWithin(process.argv.slice(3)));

const kube = connect({});
try {
  console.log(await findTargets(kube, 'api'));
} catch (err) {
  console.error(connectionHelp(err, { context: kube.context, server: kube.server }, 'mytool') ?? err);
}
```

## Development

```sh
npm install
npm test        # runs the TypeScript sources directly (Node.js 22.18 or later)
npm run build   # dist/: JavaScript and type declarations
```

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org); releases are made by
release-please and published to npm from CI.

## License

Apache-2.0

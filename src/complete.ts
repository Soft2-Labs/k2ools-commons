// Shell completion. `<tool> __complete <word…>` prints the candidates for the last word, one per line,
// then `:<directive>`: the protocol kubectl uses for a plugin's kubectl_complete-<name> helper (Cobra's).
import { chmodSync, existsSync, writeFileSync } from 'node:fs';
import { delimiter, join } from 'node:path';
import { KubeConfig } from '@kubernetes/client-node';
import { connect, expandHome } from './kube.ts';
import { findTargets, parseQuery } from './targets.ts';

/** Cobra's directives: 2 = no space after the word, 4 = no file names. */
const NO_SPACE = 2;
const NO_FILES = 4;

/** The connection flags every k2ools tool takes; their values are completed too. */
const VALUE_FLAGS: Record<string, string> = { '-n': 'namespace', '--namespace': 'namespace', '--context': 'context', '--kubeconfig': 'kubeconfig' };

/** What completion needs to know about a tool. */
export interface CompletionSpec {
  /** The command, e.g. unklog; also the Krew plugin name (kubectl-<name>, soft2/<name>). */
  name: string;
  /** Other names of the command, e.g. unk; each also becomes kubectl <alias>. */
  aliases?: string[];
  /** Long flags, offered when the word starts with "-". */
  flags: string[];
  /** Kind prefixes a query may start with, e.g. deploy/ and sts/. */
  kinds?: string[];
}

/** What the last word is: a flag, a flag's value, or the query; with the connection flags given before it. */
export function parseWords(words: string[]) {
  const cur = words.at(-1) ?? '';
  const prev = words.at(-2);
  const flags: Record<string, string> = {};
  for (let i = 0; i < words.length - 1; i++) {
    const [flag, value] = words[i]!.split(/=(.*)/s);
    const name = VALUE_FLAGS[flag!];
    if (name) flags[name] = value ?? words[++i] ?? '';
  }
  const expects = prev && !prev.includes('=') ? VALUE_FLAGS[prev] : undefined;
  return { cur, expects: expects ?? (cur.startsWith('-') ? 'flag' : 'query'), flags };
}

/** Candidates starting with `cur`, and the directive (no space when every candidate is a kind prefix). */
export function reply(cur: string, candidates: string[], directive = NO_FILES): string {
  const found = [...new Set(candidates)].filter((c) => c.startsWith(cur));
  if (found.length && found.every((c) => c.endsWith('/'))) directive |= NO_SPACE;
  return [...found, `:${directive}`].join('\n') + '\n';
}

/** Completion for one tool: the `__complete` handler and the `completion <shell>` command. */
export function completer(spec: CompletionSpec) {
  const { name, aliases = [], flags, kinds = [] } = spec;
  const names = [name, ...aliases];
  const fn = `_${name.replace(/\W/g, '_')}`;

  async function complete(words: string[]): Promise<string> {
    const { cur, expects, flags: given } = parseWords(words);
    if (expects === 'flag') return reply(cur, flags);
    if (expects === 'kubeconfig') return ':0\n'; // file names
    const kubeconfig = given.kubeconfig && expandHome(given.kubeconfig);
    if (expects === 'context') {
      const kc = new KubeConfig();
      if (kubeconfig) kc.loadFromFile(kubeconfig);
      else kc.loadFromDefault();
      return reply(cur, kc.getContexts().map((c) => c.name));
    }
    const kube = connect({ kubeconfig, context: given.context });
    if (expects === 'namespace') return reply(cur, (await kube.core.listNamespace()).items.map((n) => n.metadata!.name!));
    // A query: pod names, or deploy/<name>, sts/<name> once a kind is typed.
    const slash = cur.indexOf('/');
    if (slash < 0) return reply(cur, [...kinds, ...(await findTargets(kube, '', given.namespace)).map((t) => t.name)]);
    parseQuery(cur); // an unknown kind throws
    const kind = cur.slice(0, slash + 1);
    return reply(cur, (await findTargets(kube, kind, given.namespace)).map((t) => kind + t.name));
  }

  /** Completion for a slow or unreachable cluster gives up instead of hanging the shell. */
  function completeWithin(words: string[], ms = 5000): Promise<string> {
    const timeout = new Promise<string>((resolve) => setTimeout(() => resolve(`:${NO_FILES}\n`), ms).unref());
    return Promise.race([complete(words).catch(() => `:${NO_FILES}\n`), timeout]);
  }

  const bash = `# ${name} completion for bash: add  source <(${name} completion bash)  to ~/.bashrc
${fn}() {
  local out directive IFS=$'\\n'
  out=$("\${COMP_WORDS[0]}" __complete "\${COMP_WORDS[@]:1:COMP_CWORD}" 2>/dev/null) || return
  directive=\${out##*:}
  out=\${out%:*}
  (( directive & 2 )) && compopt -o nospace
  (( directive & 4 )) || compopt -o default
  COMPREPLY=($out)
}
complete -F ${fn} ${names.join(' ')}`;

  const zsh = `# ${name} completion for zsh: add  source <(${name} completion zsh)  to ~/.zshrc, after compinit
${fn}() {
  local out directive
  local -a lines
  out=$(\${words[1]} __complete "\${(@)words[2,CURRENT]}" 2>/dev/null) || return
  lines=("\${(@f)out}")
  directive=\${lines[-1]#:}
  lines=("\${(@)lines[1,-2]}")
  if (( directive & 4 || \${#lines} )); then
    if (( directive & 2 )); then compadd -S '' -- $lines; else compadd -- $lines; fi
  else
    _files
  fi
}
compdef ${fn} ${names.join(' ')}`;

  /** kubectl <alias>, and completion for kubectl <name> / <alias>: helpers next to the kubectl-<name> plugin. */
  function kubectlSetup(): string {
    if (process.platform === 'win32') throw new Error('completion kubectl is not available on Windows');
    const plugin = `kubectl-${name}`;
    const dirs = (process.env.PATH ?? '').split(delimiter).filter(Boolean);
    const dir = dirs.find((d) => existsSync(join(d, plugin)));
    if (!dir) throw new Error(`${plugin} is not on your PATH: install the plugin first (kubectl krew install soft2/${name})`);
    const files: Record<string, string> = {};
    for (const alias of aliases) files[`kubectl-${alias}`] = `exec ${plugin} "$@"`;
    for (const n of names) files[`kubectl_complete-${n}`] = `exec ${plugin} __complete "$@"`;
    for (const [file, command] of Object.entries(files)) {
      writeFileSync(join(dir, file), `#!/bin/sh\n# written by: ${name} completion kubectl\n${command}\n`);
      chmodSync(join(dir, file), 0o755);
    }
    const kubectlNames = names.map((n) => `kubectl ${n}`).join(' / ');
    return [
      `wrote ${Object.keys(files).join(', ')} to ${dir}`,
      `${aliases.map((a) => `kubectl ${a} now runs ${name}, and `).join('')}${kubectlNames} complete${names.length > 1 ? '' : 's'} pod names`,
      '(with kubectl completion enabled: source <(kubectl completion bash) in ~/.bashrc).',
      `Remove them with: rm ${Object.keys(files).map((f) => join(dir, f)).join(' ')}`,
    ].join('\n');
  }

  function completion(shell?: string): string {
    if (shell === 'bash') return bash;
    if (shell === 'zsh') return zsh;
    if (shell === 'kubectl') return kubectlSetup();
    throw new Error(`usage: ${name} completion bash|zsh|kubectl`);
  }

  return { complete, completeWithin, completion };
}

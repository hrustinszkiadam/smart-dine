type Messages = { [key: string]: string | Messages };

const branching = new Set(['plural', 'select', 'selectordinal']);

export function placeholders(message: string): string[] {
  const found = new Set<string>();
  const open: ('message' | 'branches')[] = [];

  for (const [token, name, type, tag] of message.matchAll(
    /\{\s*(\w+)?\s*(?:,\s*(\w+))?|\}|<(\w+)>|[^{}<]+|</g,
  )) {
    const inBranches = open.at(-1) === 'branches';
    if (tag) found.add(`<${tag}>`);
    else if (token === '}') open.pop();
    else if (token.startsWith('{') && inBranches) open.push('message');
    else if (token.startsWith('{')) {
      if (name) found.add(type ? `${name}, ${type}` : name);
      open.push(type && branching.has(type) ? 'branches' : 'message');
    }
  }

  return [...found].toSorted();
}

export function describeMessages(
  messages: Messages,
  prefix = '',
): Record<string, string[]> {
  return Object.fromEntries(
    Object.entries(messages).flatMap(([key, value]) =>
      typeof value === 'string'
        ? [[`${prefix}${key}`, placeholders(value)]]
        : Object.entries(describeMessages(value, `${prefix}${key}.`)),
    ),
  );
}

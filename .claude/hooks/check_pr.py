"""Make sure that the text of a pull request obeys .github/pull_request_template.md.

To examine a file: python3 .claude/hooks/check_pr.py FILE
Without a file, this is a Claude hook: it reads the tool call from stdin. Exit code 2 stops the call.
"""
import json, os, pathlib, re, sys

SECTIONS = ['Description', 'Changes', 'Checks', 'Screenshots']
MAX_WORDS = 100
FOOTER = re.compile(r'^(---|🤖.*)\s*$', re.M)
HELP = 'Use the skill create-pr. It reads .github/pull_request_template.md.'


def find_errors(body):
    """Give the list of errors in the text of a pull request."""
    errors = []
    if '<!--' in body: errors.append('Remove the template comments.')
    parts = re.split(r'^## +(.+?)\s*$', re.sub(r'<!--.*?-->', '', body, flags=re.S), flags=re.M)
    if parts[1::2] != SECTIONS:
        return errors + ['Use only these headings, in this sequence: ' + ', '.join('## ' + s for s in SECTIONS) + '.']
    if parts[0].strip(): errors.append('Put all the text below the headings.')
    text = {name: FOOTER.split(content)[0].strip() for name, content in zip(parts[1::2], parts[2::2])}
    errors += [f'Write the section "{name}".' for name in SECTIONS if not text[name]]
    if len(text['Description'].split()) > MAX_WORDS:
        errors.append(f'Write a maximum of {MAX_WORDS} words in "Description".')
    if text['Changes'] and not re.search(r'^[-*] +\S', text['Changes'], re.M):
        errors.append('Write "Changes" as a list.')
    if text['Checks'] and not re.search(r'^[-*] \[[ xX]\] +\S', text['Checks'], re.M):
        errors.append('Write "Checks" as a list with "- [x]" or "- [ ]".')
    return errors


def examine_command(command, cwd):
    """Give the errors of a shell command. A command that does not write a pull request has no errors."""
    # Join the lines that end with "\", then examine each command separately.
    for part in re.split(r'\n|;|&&|\|\|', command.replace('\\\n', ' ')):
        cli = re.search(r'\bgh\s+pr\s+(create|edit)\b', part)
        api = re.search(r'\bgh\s+api\b.*\brepos/[^/\s]+/[^/\s]+/pulls(/\d+)?(?=[\s\'"]|$)', part)
        if not cli and not api: continue
        file = re.search(r'body=@([^\s\'"]+)' if api else r'(?:--body-file|-F)[\s=]+[\'"]?([^\s\'"]+)', part)
        if api:
            method = re.search(r'(?:-X|--method)[\s=]*[\'"]?(\w+)', part)
            fields = re.search(r'\s(-f|-F|--field|--raw-field|--input)\b', part)
            if (method.group(1).upper() if method else 'POST' if fields else 'GET') not in ('POST', 'PATCH'): continue
            update, has_body = bool(api.group(1)), re.search(r'\bbody=|--input\b', part)
        else:
            update, has_body = cli.group(1) == 'edit', re.search(r'\s(--body|--body-file|-b|-F)\b', part)
        if update and not has_body: continue  # For example, a new title.
        path = pathlib.Path(cwd, os.path.expanduser(file.group(1))) if file else None
        if not path or not path.is_file():
            return ['Write the text to a file first, in a separate command. Then give its full path: -F body=@/full/path/pr.md']
        errors = find_errors(path.read_text(encoding='utf-8'))
        if errors: return errors
    return []


def examine_call(call):
    """Give the errors of a Claude tool call."""
    data = call.get('tool_input', {})
    if call.get('tool_name') == 'Bash':
        return examine_command(data.get('command', ''), call.get('cwd') or '.')
    if 'update' in call.get('tool_name', '') and data.get('body') is None: return []
    return find_errors(data.get('body') or '')


if __name__ == '__main__':
    if len(sys.argv) > 1: found = find_errors(pathlib.Path(sys.argv[1]).read_text(encoding='utf-8'))
    else: found = examine_call(json.load(sys.stdin))
    if found:
        print('The pull request does not obey the template.', *('- ' + e for e in found), HELP, sep='\n', file=sys.stderr)
        sys.exit(2)

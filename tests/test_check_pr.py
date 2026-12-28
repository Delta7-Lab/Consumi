"""Tests of the pull request check. To start them: python3 tests/test_check_pr.py"""
import json, pathlib, subprocess, sys, tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
CHECK = ROOT / '.claude/hooks/check_pr.py'
GOOD = '''## Description
The chart shows the cost. Closes #9

## Changes
- The chart shows the cost of each month.

## Checks
- [x] `python3 tests/test_app.py`: 55 of 55 pass
- [ ] Prettier check: not done, no files changed

## Screenshots
No visible change.

🤖 Generated with a tool
'''
results = []

def ok(name, passed, seen=''):
    results.append(bool(passed)); print('ok ' if passed else 'NO ', name, '' if passed else f'-> {seen!r}')

def hook(tool, **data):
    call = json.dumps(dict(tool_name=tool, tool_input=data, cwd=folder))
    return subprocess.run([sys.executable, CHECK], input=call, capture_output=True, text=True)

def allows(name, tool, **data): r = hook(tool, **data); ok(name, r.returncode == 0, r.stderr)
def stops(name, message, tool, **data):
    r = hook(tool, **data); ok(name, r.returncode == 2 and message in r.stderr, (r.returncode, r.stderr))

MCP = 'mcp__github__create_pull_request'
API = 'gh api repos/{owner}/{repo}/pulls'

with tempfile.TemporaryDirectory() as folder:
    pathlib.Path(folder, 'good.md').write_text(GOOD, encoding='utf-8')
    pathlib.Path(folder, 'bad.md').write_text('Some text', encoding='utf-8')
    template = (ROOT / '.github/pull_request_template.md').read_text(encoding='utf-8')

    allows('correct text', MCP, body=GOOD)
    stops('text without headings', 'headings', MCP, body='Some text')
    stops('no text', 'headings', MCP)
    stops('template that is not filled in', 'comments', MCP, body=template)
    ok('the template has the correct headings', 'headings' not in hook(MCP, body=template).stderr)
    stops('one more heading', 'headings', MCP, body=GOOD + '\n## Notes\nText\n')
    stops('incorrect sequence', 'headings', MCP, body=GOOD.replace('## Changes', '## X').replace('## Checks', '## Changes').replace('## X', '## Checks'))
    stops('empty screenshots, with a footer', 'Screenshots', MCP, body=GOOD.replace('No visible change.', ''))
    stops('changes without a list', 'Changes', MCP, body=GOOD.replace('- The chart', 'The chart'))
    stops('checks without boxes', 'Checks', MCP, body=GOOD.replace('[x] ', '').replace('[ ] ', ''))
    stops('long description', '100 words', MCP, body=GOOD.replace('The chart shows the cost.', 'word ' * 101))
    allows('update of the title only, MCP', 'mcp__github__update_pull_request', title='New')

    allows('gh api with a correct file', 'Bash', command=f"{API} -f title='A' -F body=@{folder}/good.md --jq .html_url")
    allows('gh api on two lines', 'Bash', command=f"{API} -f title='A' \\\n  -F body=@good.md")
    stops('gh api with an incorrect file', 'headings', 'Bash', command=f'{API} -f title=A -F body=@bad.md')
    stops('gh api on two lines with an incorrect file', 'headings', 'Bash', command=f'{API} -f title=A \\\n  -F body=@bad.md')
    stops('gh api with text in the command', 'to a file', 'Bash', command=f"{API} -f title=A -f body='Some text'")
    stops('gh api with a file that does not exist', 'to a file', 'Bash', command=f'{API} -f title=A -F body=@none.md')
    stops('update of the text', 'headings', 'Bash', command=f'{API}/4 -X PATCH -F body=@bad.md')
    stops('gh pr create without a file', 'to a file', 'Bash', command='git push && gh pr create --fill')
    allows('gh pr create with a correct file', 'Bash', command='gh pr create --title A --body-file good.md')
    allows('update of the title only', 'Bash', command=f'{API}/4 -X PATCH -f title=New')
    allows('list of pull requests', 'Bash', command=f"gh api 'repos/a/b/pulls?state=all'")
    allows('list with fields', 'Bash', command=f'{API} -X GET -f state=all')
    allows('one pull request', 'Bash', command=f'{API}/4 --jq .title')
    allows('comment on a pull request', 'Bash', command=f'{API}/4/comments -f body=Text')
    allows('other command', 'Bash', command='git status')

print(f'\n{sum(results)} of {len(results)} pass')
sys.exit(not all(results))

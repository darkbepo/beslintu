#!/usr/bin/python3
# Tests for the Beslintu Updater's window logic (spec 014, ticket 02): fed the
# update command's event lines, what does the window show? No display needed.
# Usage: tests/updater.py [DIR]  (default: the source tree's updater folder).
import os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '../packages/look/usr/lib/beslintu/updater'))
import model  # noqa: E402

FAILED = 0


def check(desc, got, want):
    global FAILED
    if got == want:
        print('PASS  ' + desc)
    else:
        print(f'FAIL  {desc}\n      got  {got!r}\n      want {want!r}')
        FAILED = 1


def play(lines, code, run=None):
    run = run or model.Run()
    run.start()
    for l in lines:
        run.feed(l)
    run.finish(code)
    return run


r = model.Run()
v = r.view()
check('start: one Update now button, no progress', (v['heading'], v['buttons'], v['progress']),
      ('Update this PC', ['Update now'], None))
check('start: says what it covers', v['text'], 'Installs every update for Ubuntu, Beslintu, your apps and snaps.')
check('start: no Details before a run', v['details'], False)

r = model.Run()
r.start()
for l in ['step apt', 'status Checking for updates…', 'progress 10', 'status Installing 3 updates…', 'progress 55']:
    r.feed(l)
v = r.view()
check('running: status text and progress, no buttons', (v['heading'], v['text'], v['progress'], v['buttons']),
      ('Updating…', 'Installing 3 updates…', 0.55, []))
r.feed('progress 40')
check('running: progress never goes back', r.view()['progress'], 0.55)
r.feed('progress 250')
check('running: progress never past 100 %', r.view()['progress'], 1.0)

ALL = ['result apt ok 12', 'result helper ok 1', 'result snap ok 0']
v = play(ALL + ['end ok 13'], 0).view()
check('done: Up to date, the count, no buttons', (v['heading'], v['text'], v['buttons']),
      ('Up to date', '13 updates installed', []))
v = play(ALL + ['restart', 'end ok 13'], 0).view()
check('done with restart: Restart now and a line saying why', (v['text'], v['buttons']),
      ('13 updates installed\nRestart to finish the updates.', ['Restart now']))
v = play(['result apt ok 1', 'end ok 1'], 0).view()
check('one update: singular', v['text'], '1 update installed')
v = play(['result apt ok 0', 'end ok 0'], 0).view()
check('nothing new', (v['heading'], v['text']), ('Up to date', 'Nothing new'))

v = play(['log E: Failed to fetch x', 'result apt failed 0', 'result helper ok 0', 'result snap ok 2', 'end failed 2'], 1).view()
check('a step failed: names it, Try again, Details', (v['heading'], v['text'], v['buttons'], v['details']),
      ('Some updates failed', '2 updates installed. Failed: system and app updates. Details shows what went wrong.',
       ['Try again'], True))
v = play(['result apt ok 0', 'result helper failed 0', 'result snap failed 0', 'restart', 'end failed 0'], 1).view()
check('two steps failed, restart needed: both named, Try again first',
      (v['text'], v['buttons']),
      ('Failed: new Beslintu apps, snaps. Details shows what went wrong.', ['Try again', 'Restart now']))
r = play(['step apt', 'log Traceback ...'], 1)
check('command died without an end line: failed', (r.phase, r.view()['heading']), ('done', 'Some updates failed'))
check('log lines kept for Details', r.log, ['Traceback ...'])

r = play(['step apt', 'removals oldlib0 gnome-old'], 3)
v = r.view()
check('removals: asks, names them, Continue / Cancel', (r.phase, v['buttons']), ('asking', ['Continue', 'Cancel']))
check('removals: the text', v['text'], 'To finish the updates, these would be removed: oldlib0, gnome-old.\n'
      'Cancel installs the other updates and keeps them.')
check('Continue reruns with --allow-removals', model.Run.answer(r, True), '--allow-removals')
check('after answering: running again, fresh', (r.phase, r.removals, r.log), ('running', [], []))
r = play(['removals x'], 3)
check('Cancel reruns with --keep-installed', r.answer(False), '--keep-installed')

for code in (126, 127):
    r = play([], code)
    v = r.view()
    check(f'password not given (pkexec {code}): back to the start with a note', (r.phase, v['text'], v['buttons']),
          ('idle', 'Not updated: the password was not given.', ['Update now']))
r.start()
check('the note goes away on the next run', (r.note, r.view()['heading']), ('', 'Updating…'))

r = play(['end ok 3'], 0)
r.start()
check('Try again starts clean', (r.total, r.restart, r.results, r.ended, r.progress), (0, False, {}, None, 0.0))
r.feed('garbage line')
r.feed('progress x')
check('unknown or broken lines are ignored', (r.status, r.progress), ('Starting…', 0.0))

print('ALL PASSED' if not FAILED else 'SOME FAILED')
sys.exit(FAILED)

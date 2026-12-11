# The Beslintu Updater's logic (spec 014): turns the update command's event
# lines into what the window shows. No GTK here, so tests run without a
# display (tests/updater.py).

IDLE, RUNNING, ASKING, DONE = 'idle', 'running', 'asking', 'done'


def plural(n, word):
    return f'{n} {word}{"" if n == 1 else "s"}'


class Run:
    def __init__(self):
        self.phase = IDLE
        self.note = ''           # why we're back at the start (password not given)
        self.reset()

    def reset(self):
        self.status = ''
        self.progress = 0.0
        self.log = []
        self.results = {}
        self.total = 0
        self.restart = False
        self.removals = []
        self.ended = None        # 'ok' | 'failed' once the end line came

    def start(self):
        self.reset()
        self.note = ''
        self.phase = RUNNING
        self.status = 'Starting…'

    def feed(self, line):
        kind, _, rest = line.rstrip('\n').partition(' ')
        if kind == 'status':
            self.status = rest
        elif kind == 'progress':
            try:
                self.progress = max(self.progress, min(100, int(rest)) / 100)
            except ValueError:
                pass
        elif kind == 'log':
            self.log.append(rest)
        elif kind == 'removals':
            self.removals = rest.split()
        elif kind == 'result':
            parts = rest.split()
            if len(parts) == 3:
                self.results[parts[0]] = parts[1]
        elif kind == 'restart':
            self.restart = True
        elif kind == 'end':
            parts = rest.split()
            self.ended = parts[0] if parts else 'failed'
            try:
                self.total = int(parts[1])
            except (IndexError, ValueError):
                pass

    def finish(self, code):
        """The command exited with code. 126/127 without any event: pkexec
        was cancelled or refused (no password)."""
        if self.removals and code == 3:
            self.phase = ASKING
        elif code in (126, 127) and not self.results and not self.log and self.ended is None:
            self.phase = IDLE
            self.note = 'Not updated: the password was not given.'
        else:
            if self.ended is None:
                self.ended = 'failed'
            self.phase = DONE

    def answer(self, keep_going):
        """The removals question: Continue (True) or Cancel (False). Returns
        the option for the next run."""
        self.start()
        return '--allow-removals' if keep_going else '--keep-installed'

    def view(self):
        """What the window shows: heading, text, progress (None = hidden),
        buttons (first is the main one) and whether Details is offered."""
        if self.phase == IDLE:
            return {'heading': 'Update this PC',
                    'text': self.note or 'Installs every update for Ubuntu, Beslintu, your apps and snaps.',
                    'progress': None, 'buttons': ['Update now'], 'details': bool(self.log)}
        if self.phase == RUNNING:
            return {'heading': 'Updating…', 'text': self.status, 'progress': self.progress,
                    'buttons': [], 'details': True}
        if self.phase == ASKING:
            names = ', '.join(self.removals)
            return {'heading': 'Some programs would be removed',
                    'text': f'To finish the updates, these would be removed: {names}.\n'
                            'Cancel installs the other updates and keeps them.',
                    'progress': None, 'buttons': ['Continue', 'Cancel'], 'details': True}
        restart = ['Restart now'] if self.restart else []
        done = plural(self.total, 'update') + ' installed' if self.total else 'Nothing new'
        if self.ended == 'ok':
            text = done + ('\nRestart to finish the updates.' if self.restart else '')
            return {'heading': 'Up to date', 'text': text, 'progress': None,
                    'buttons': restart, 'details': True}
        failed = [s for s, r in self.results.items() if r == 'failed']
        names = {'apt': 'system and app updates', 'helper': 'new Beslintu apps', 'snap': 'snaps'}
        what = ', '.join(names.get(s, s) for s in failed) or 'the update'
        text = f'Failed: {what}. Details shows what went wrong.'
        if self.total:
            text = plural(self.total, 'update') + ' installed. ' + text
        return {'heading': 'Some updates failed', 'text': text, 'progress': None,
                'buttons': ['Try again'] + restart, 'details': True}

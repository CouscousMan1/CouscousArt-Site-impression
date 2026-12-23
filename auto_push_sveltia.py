import hashlib
import os
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent
LOCK = ROOT / '.sveltia-sync.lock'
LOG = ROOT / 'sveltia-sync.log'
WATCH_FILE = ROOT / 'assets' / 'data' / 'catalogue.json'
UPLOADS = ROOT / 'assets' / 'img' / 'uploads'

ENV = dict(os.environ)
ENV['GIT_TERMINAL_PROMPT'] = '0'


def log(msg):
    line = f"[{datetime.now().strftime('%H:%M:%S')}] {msg}"
    with open(LOG, 'a', encoding='utf-8') as f:
        f.write(line + '\n')
    print(line, flush=True)


def pid_alive(pid):
    try:
        os.kill(pid, 0)
        return True
    except OSError:
        return False


def acquire_lock():
    if LOCK.exists():
        try:
            old_pid = int(LOCK.read_text().strip())
            if pid_alive(old_pid):
                log(f'Synchronisation déjà active (PID {old_pid}) — aucune seconde instance lancée.')
                return False
        except Exception:
            pass
    LOCK.write_text(str(os.getpid()))
    return True


def compute_hash():
    h = hashlib.sha256()
    files = []
    if WATCH_FILE.exists():
        files.append(WATCH_FILE)
    if UPLOADS.exists():
        for p in sorted(UPLOADS.rglob('*')):
            if p.is_file() and p.name != '.gitkeep':
                files.append(p)
    for p in sorted(files, key=lambda x: str(x)):
        h.update(str(p.relative_to(ROOT)).encode('utf-8'))
        h.update(p.read_bytes())
    return h.hexdigest()


def run_git(args, timeout=90):
    return subprocess.run(['git'] + args, cwd=str(ROOT), env=ENV, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=timeout)


def sync_once():
    add = run_git(['add', '--', 'assets/data/catalogue.json', 'assets/img/uploads'])
    if add.returncode != 0:
        log('git add échoué : ' + add.stderr.strip()[:200])
        return False
    diff = run_git(['diff', '--cached', '--quiet'])
    if diff.returncode == 0:
        return True  # Rien de nouveau à publier
    commit = run_git(['-c', 'user.name=CouscousMan', '-c', 'user.email=jerem.haddad24@gmail.com', 'commit', '-m', 'Boutique mise à jour via Sveltia CMS (publication auto)'])
    if commit.returncode != 0:
        log('git commit échoué : ' + commit.stderr.strip()[:200])
        return False
    pull = run_git(['pull', '--rebase', 'origin', 'main'], timeout=120)
    if pull.returncode != 0:
        log('git pull --rebase avertissement : ' + pull.stderr.strip()[:200])
        run_git(['rebase', '--abort'])
    push = run_git(['push', 'origin', 'main'], timeout=120)
    if push.returncode == 0:
        log('PUBLIÉ EN LIGNE sur GitHub ! Le site public se met à jour en ~1 min.')
        return True
    log('git push échoué (nouvelle tentative plus tard) : ' + push.stderr.strip()[:200])
    return False


def main():
    if '--dry-run' in sys.argv:
        log(f'DRY-RUN OK — hash initial calculé ({compute_hash()[:10]}). Git remote : {run_git(["remote", "get-url", "origin"]).stdout.strip()}')
        return
    if not acquire_lock():
        return
    log('Surveillance de Sveltia locale active (enregistrer dans Sveltia publie en ligne automatiquement).')
    last_hash = compute_hash()
    pending_since = None
    try:
        while True:
            time.sleep(3)
            try:
                cur = compute_hash()
                if cur != last_hash:
                    pending_since = time.time()
                    last_hash = cur
                if pending_since and (time.time() - pending_since) >= 8:
                    pending_since = None
                    sync_once()
            except Exception as e:
                log('Erreur boucle surveillance : ' + str(e)[:200])
                time.sleep(5)
    finally:
        try:
            LOCK.unlink(missing_ok=True)
        except Exception:
            pass


if __name__ == '__main__':
    main()

# Security

## Supported versions

IFLoom is before 1.0. Fixes go into the latest release of each package, so upgrade to it before you report a problem.

## Reporting a problem

Report it privately through GitHub: [Report a vulnerability](https://github.com/IFLoom/ifloom/security/advisories/new)
(the Security tab, then "Report a vulnerability"). Don't open a public issue or discussion for it.

Say what's affected, how to reproduce it and what it lets someone do. You'll get a reply in the advisory, and the fix is
credited to you when it's published, unless you'd rather it wasn't.

## Scope

A game built with IFLoom is a static page that runs in the player's browser, so most of what matters is in what the
engine reads from outside: saves, mods and packs (`loadState`, `upgradePack`), unlock codes (`@ifloom/plugin-unlocks`),
and anything the CLI or `create-ifloom` runs on a game maker's machine. Content the unlocks plugin encrypts should stay
unreadable without its code; someone sharing a code they were given isn't a vulnerability.

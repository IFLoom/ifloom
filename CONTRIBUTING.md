# Contributing to IFLoom

Thanks for helping. A question or an idea you'd like to talk through goes in
[Discussions](https://github.com/IFLoom/ifloom/discussions); a bug or a request goes in an
[issue](https://github.com/IFLoom/ifloom/issues/new/choose). Report a security problem privately, as
[SECURITY.md](.github/SECURITY.md) says.

IFLoom is an npm workspaces monorepo: the engine, its plugins, the UIs and the CLI are each a
package in `packages/`, and the examples in `examples/` play them.

## Set up

You need Node 22.18 or later and npm.

```sh
git clone https://github.com/IFLoom/ifloom.git
cd ifloom
npm install
npm test
```

The checkout runs each package's TypeScript source, so there's nothing to build first. Play an example, or try your
change in a game of your own:

```sh
npm run dev -w @ifloom/example-novel   # play The Letter in your browser
npm run new -- my-story                # makes games/my-story, which git ignores
```

[Working from the repository](https://ifloom.dev/docs/how-to/work-in-the-repository) covers games inside the checkout
and beside it.

## Make a change

[AGENTS.md](AGENTS.md) is the contributor guide: what each package is, the rules the engine keeps, how the packages
depend on each other, and the words the docs and the code use. Read it before a change to the engine or a plugin.

- **Docs.** Anything a package exports is documented in `docs/content/docs/`, in the same change.
- **Checks.** `scripts/verify.sh` runs what your change can break, from the files it touches. `npm run check` is the
  format, lint and typecheck. The website's own check needs its repo, which is private, so run
  `scripts/verify.sh --no-docs`: CI leaves it out of a pull request from a fork too, and the maintainer runs it before
  merging.
- **A changeset.** A change a game maker would notice in a published package adds one, with `npm run changeset`
  ([.changeset/README.md](.changeset/README.md) says how to write it). CI fails a pull request that changes a package
  without one. The docs, the examples and the tooling need none.

## Pull requests

For anything bigger than a fix, open an issue or a discussion first, so the shape can be agreed before you write it.
Every pull request needs CI to pass and a review from the maintainer, who merges it; a pull request from a fork waits
for a maintainer to approve its first CI run.

## How a release happens

Packages are versioned on their own with [Changesets](https://github.com/changesets/changesets). Once your pull request
is merged, a bot keeps a "Version packages" pull request open with the coming versions and changelogs. A maintainer
merges it to publish, and only the packages that changed get a new version. AGENTS.md, under Releasing, has the
details.

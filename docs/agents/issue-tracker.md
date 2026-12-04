# Issue tracker

Specs and tickets are local markdown.
Spec: `docs/specs/NNN-<slug>.md` (from `001`). Tickets:
`docs/specs/NNN-<slug>/NN-<slug>.md` (from `01`, blockers first, one per file).
Each names its milestone and affected goals. Top lines:

```
# NN: <title>

Status: ready-for-agent | in-progress | done | wontfix
Blocked by: NN, NN | None
Claimed by: <tool> · <PC name, or cloud> · <YYYY-MM-DD HH:MM>   (only while in progress)
Milestone: M<n>
Goals: G<n>, G<n>
```

Discussion goes under `## Comments` at the bottom. "Publish" = write the file
with `Status: ready-for-agent`. "Fetch" = read the file. "Close" =
`Status: done`, tick criteria; closed by commit, not PR.

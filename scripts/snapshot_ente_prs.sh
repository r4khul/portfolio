#!/usr/bin/env bash
# Saves my merged and open Ente pull requests, with the lines each one changed,
# for the Ente work record to count from before GitHub answers, or if it cannot.
# Needs the GitHub CLI, signed in. Run from the repository root.
set -euo pipefail

out="src/data/ente-pr-snapshot.json"

gh api graphql --paginate \
  -f q='repo:ente/ente author:r4khul is:pr is:public' \
  -f query='query($q: String!, $endCursor: String) {
    search(query: $q, type: ISSUE, first: 100, after: $endCursor) {
      pageInfo { hasNextPage endCursor }
      nodes { ... on PullRequest { number title state additions deletions } }
    }
  }' \
  --jq '.data.search.nodes[] | select(.state != "CLOSED")
        | {number, title, status: (if .state == "OPEN" then "review" else "merged" end), additions, deletions}' \
  | jq -s 'sort_by(-.number)' > "$out"

echo "Saved $(jq length "$out") pull requests to $out"

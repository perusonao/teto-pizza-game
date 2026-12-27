#!/usr/bin/env bash
# Hermetic tests for scripts/ops. Usage: bash scripts/ops/test-ops.sh
# 1) node:test suites (logic, claims, overlap, collector with a fake API, static safety)
# 2) mutation check: deliberately broken copies of the logic MUST make the suite fail, otherwise the
#    tests would not notice a Gate that hides failures or trusts the wrong head / author.
# shellcheck disable=SC2016  # the sed programs below are literal text, not shell expansions
set -u
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
fail=0

echo "== 1. suites"
if node --test "$here/ops.test.mjs" "$here/regress.test.mjs" "$here/pagination.test.mjs" "$here/safety.test.mjs"; then echo "suites pass"; else echo "suites FAILED"; exit 1; fi

echo "== 2. mutation check (each broken copy must be caught)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

mutate() { # name file sed-expression
  local name="$1" file="$2" expr="$3"
  rm -rf "$work/m" && mkdir -p "$work/m/scripts" "$work/m/.github" && cp -r "$here" "$work/m/scripts/ops" && cp -r "$here/../../.github/workflows" "$work/m/.github/workflows"
  sed -i -E "$expr" "$work/m/scripts/ops/$file"
  if cmp -s "$here/$file" "$work/m/scripts/ops/$file"; then echo "FAIL  $name: mutation did not change the file"; fail=1; return; fi
  if node --test "$work/m/scripts/ops/ops.test.mjs" "$work/m/scripts/ops/regress.test.mjs" "$work/m/scripts/ops/pagination.test.mjs" "$work/m/scripts/ops/safety.test.mjs" > "$work/out.txt" 2>&1; then
    echo "FAIL  $name: mutant survived"; fail=1
  else
    echo "ok    $name"
  fi
}

mutate "counts CI of other heads"        lib/gate-state.mjs 's/if \(c\.headSha !== head\) \{/if (false) {/'
mutate "drops rerun history"             lib/gate-state.mjs 's/if \(failedBefore\.length === 0\) continue;/continue;/'
mutate "reviewed sha matches any prefix" lib/gate-state.mjs 's/reviewed\.length >= 7 && //'
mutate "claims merge approval"           lib/gate-state.mjs 's/mergeApproval: "NOT_ASSESSED"/mergeApproval: "APPROVED"/'
mutate "ready despite open threads"      lib/gate-state.mjs 's/facts\.threads && facts\.threads\.unresolved > 0/false/'
mutate "ignores unmerged dependency"     lib/gate-state.mjs 's/unresolvedDeps = facts\.dependencies\.filter\(.*$/unresolvedDeps = [];/'
mutate "trusts any Codex author"         lib/trust.mjs 's/return comment\?\.user\?\.login === CODEX_LOGIN && comment\?\.user\?\.type === "Bot";/return true;/'
mutate "trusts any claim author"         lib/trust.mjs 's/return TRUSTED_ASSOCIATIONS\.has\(comment\?\.author_association\);/return true;/'
mutate "accepts non-repo REST paths"     collect-facts.mjs 's/if \(!path\.startsWith\("\/repos\/"\)\) throw/if (false) throw/'
mutate "treats cancelled CI as green"    lib/gate-state.mjs 's/"timed_out", "action_required", "startup_failure", "cancelled", "stale"/"timed_out", "action_required", "startup_failure", "stale"/'

# Reverting each fix of the PR #572 independent review (F1-F10, P3) must be caught by regress.test.mjs.
mutate "F1 ignores workflow runs of the head"      lib/gate-state.mjs 's/for \(const r of facts\.runs\) \{/for (const r of []) {/'
mutate "F2 drafts can be ready"                    lib/gate-state.mjs 's/if \(pr\.draft \|\| mergeable === "draft"\) blockers\.push/if (false) blockers.push/'
mutate "F2 behind is ignored"                      lib/gate-state.mjs 's/if \(mergeable === "behind"\) blockers/if (false) blockers/'
mutate "F2 unknown mergeable_state accepted"       lib/gate-state.mjs 's/else if \(!MERGEABLE_KNOWN\.has\(mergeable\)\)/else if (false)/'
mutate "F3 HOLD matches any prose"                 lib/hold.mjs 's/return BODY_HOLD\.test\(stripFences\(body\)\);/return \/\\bhold\\b\/i.test(body);/'
mutate "F3 HOLD outranks other blockers"           lib/gate-state.mjs 's/^  "CLOSED",$/  "CLOSED",\n  "HOLD",/'
mutate "F4 any receipt counts as clean"            collect-facts.mjs 's/clean: CLEAN_RECEIPT\.test\(body\)/clean: true/'
mutate "F4 null findings count as clean"           collect-facts.mjs 's/hasUnresolved: typeof st\.has_unresolved_findings === "boolean" \? st\.has_unresolved_findings : null/hasUnresolved: st.has_unresolved_findings === true/'
mutate "F5 Codex error comments are ignored"       lib/gate-state.mjs 's/else if \(hasError\(headAt\)\) \{/else if (false) {/'
mutate "F6 truncated lists look complete"          collect-facts.mjs 's/throw new TruncatedError\(`\$\{path\.split\("\?"\)\[0\]\} has more than \$\{maxPages \* 100\} items`\);/return all;/'
mutate "F6 failed reads are not recorded"          collect-facts.mjs 's/gaps\.push\(`\$\{label\}: \$\{e\.message\}`\);/void 0;/'
mutate "F8 HTML is not stripped"                   lib/sanitize.mjs 's/\.replace\(\/\[<>\]\/g, ""\)/.replace(\/x^\/g, "")/'
mutate "F8 control characters are kept"            lib/sanitize.mjs 's/\.replace\(CONTROL, " "\)/.replace(\/x^\/g, " ")/'
mutate "F9 directory claims match nothing"         lib/overlap.mjs 's/return file === dir \|\| file\.startsWith\(`\$\{dir\}\/`\);/return file === dir;/'
mutate "F10 foreign refs read as local"            lib/claims.mjs 's/\(\?<!\[\\w\/\.-\]\)#/#/'
mutate "P3 fenced claim examples are live"         lib/claims.mjs 's/stripFences\(c\.body\)\.matchAll/c.body.matchAll/'
mutate "P3 null Codex body throws"                 collect-facts.mjs 's/const body = typeof c\?\.body === "string" \? c\.body : "";/const body = c.body;/'

mutate "N1 only the first 30 legacy statuses are read" collect-facts.mjs 's|api\.restAll\(`/repos/\$\{repo\}/commits/\$\{head\}/statuses`, null\)|api.rest(`/repos/${repo}/commits/${head}/statuses`)|'
mutate "N1 older superseded statuses all count"    collect-facts.mjs 's/if \(!latest\.has\(s\.context\)\) latest\.set\(s\.context, s\);/latest.set(`${s.context}${Math.random()}`, s);/'
mutate "N2 summary errors measured from commit date" lib/gate-state.mjs 's/hasError\(Number\.isNaN\(summaryAt\) \? headAt : summaryAt\)/hasError(headAt)/'
mutate "N5 same-instant errors are ignored"         lib/gate-state.mjs 's/ms\(o\.at\) >= cutoff/ms(o.at) > cutoff/'
mutate "N4 unclosed fences stay live"               lib/hold.mjs 's/return closed\.replace\(.*$/return closed;/'

# Owner Gate pagination fix (run 40879496988): each fix reverted must be caught by pagination.test.mjs.
mutate "G1 truncation discards the comments already read" collect-facts.mjs 's/repoComments = dedupeById\(Array\.isArray\(e\.partial\) \? e\.partial : \[\]\);/repoComments = [];/'
mutate "G2 an exact multiple of the cap looks truncated" collect-facts.mjs 's/\.length === 0\) return all;/.length === -1) return all;/'
mutate "G3 the repo comment cap is 500 again"      collect-facts.mjs 's/REPO_COMMENT_MAX_PAGES = 30;/REPO_COMMENT_MAX_PAGES = 5;/'
mutate "G4 repo gaps do not block READY"           lib/gate-state.mjs 's/if \(!repoGaps\.length\) return results;/return results;/'
mutate "G5 repo gaps are not applied in the report" owner-gate.mjs 's/applyRepoGaps\(prFacts\.map\(\(f\) => evaluateGate\(f\)\), repoGaps\)/prFacts.map((f) => evaluateGate(f))/'
mutate "G6 a non-list page is read as empty"       collect-facts.mjs 's/if \(!Array\.isArray\(items\)\) throw new Error/if (false) throw new Error/'
mutate "G7 duplicate comments are not removed"     collect-facts.mjs 's/if \(seen\.has\(id\)\) return false;/void 0;/'
mutate "G8 'active 0' is shown without a warning"  lib/render.mjs 's/repoGaps\.some\(\(g\) => g\.startsWith\("claims:"\)\)\) L\.push/false) L.push/'

# Directory / file claim overlap and quoted review requests (regress.test.mjs).
mutate "O1 directory claims overlap in one order only" lib/overlap.mjs 's/matchesGlob\(a, b\) \|\| matchesGlob\(b, a\);/matchesGlob(a, b);/'
mutate "O2 quoted review requests count"               collect-facts.mjs 's/test\(liveText\(body\)\)/test(body)/'
if [ "$fail" -ne 0 ]; then echo "mutation check FAILED"; exit 1; fi
echo "mutation check passed"

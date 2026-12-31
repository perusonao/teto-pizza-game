#!/usr/bin/env bash
# Issue #201 A1 / CI lightweight (measure 2): decide whether a pull_request run of
# .github/workflows/e2e-webkit.yml needs the heavy WebKit E2E job and which shard mode to run.
# Writes `webkit_required=<true|false>`, `webkit_mode=<full|draft|none>`, `reason=<text>`, and
# `tested_base=<sha>` to $GITHUB_OUTPUT (stdout when unset, for local runs) and always exits 0 --
# every error path resolves to webkit_required=true, webkit_mode=full ("fail-safe"), never to a
# skip or reduced run.
#
# Decision order:
#   0. Issue #207 Phase 2A forcing rules (checked first, never a skip or draft reduction):
#      a. EVENT_NAME other than pull_request (push to main = post-merge Full, workflow_dispatch
#         = manual Full) -> run full (8 shards).
#      b. The PR carries the `webkit-full` label -> run full (bypasses both skips and draft
#         reduction). Labels are read live from the API (so a re-run after labelling sees it),
#         falling back to the event payload (PR_LABELS). The workflow deliberately has no `labeled`
#         trigger: with PR-scoped cancel-in-progress, any label event would cancel a running run.
#   1. Whole PR diff (merge-base(base, head) -> head) is documentation-only
#        -> skip (Case A: docs-only PR, webkit_mode=none).
#   2. Push to an existing PR (synchronize) whose diff since the previous head is
#      documentation-only, AND the previous head already has a successful "WebKit Gate"
#      check run, AND that gate recorded the same tested base as this run's merge ref,
#      AND its recorded level satisfies this run's target mode (full requires level=full;
#      draft accepts level=full or level=draft)
#      -> skip, reusing that WebKit evidence (e.g. a Result Report commit on top of a runtime
#      commit that already passed WebKit). If `main` moved in between, or if a Ready PR only has
#      Draft-level evidence on the previous head, WebKit runs.
#   3. Anything else -> run WebKit:
#      - Draft PR (`draft == true`, read live from API with fallback to PR_DRAFT) -> webkit_mode=draft
#        (reduced 2-shard run on webkit-390x844; full 8-shard suite runs after Ready via ready_for_review).
#      - Ready PR / unknown draft state -> webkit_mode=full (full 8-shard suite).
#
# Also outputs `tested_base`: the base-branch commit this run's merge ref (MERGE_SHA, i.e.
# github.sha) was built on. WebKit Gate records it in its annotation so a later run can compare.
#
# Required env (pull_request): BASE_SHA, HEAD_SHA. Optional: EVENT_NAME (default pull_request),
# MERGE_SHA, BEFORE_SHA (synchronize only), PR_NUMBER + PR_LABELS + PR_DRAFT,
# GH_TOKEN + REPO (needed for step 2's check-run lookup and live label/draft reads; without them
# step 2 falls through to "run" and labels/draft come from PR_LABELS/PR_DRAFT only).
set -uo pipefail

out="${GITHUB_OUTPUT:-/dev/stdout}"
classifier="$(cd "$(dirname "$0")" && pwd)/classify-webkit.mjs"
zero_sha="0000000000000000000000000000000000000000"

emit() {
  local required="$1" reason="${2//$'\n'/ }" mode="${3:-}"
  if [ -z "$mode" ]; then
    if [ "$required" = false ]; then mode=none; else mode=full; fi
  fi
  {
    echo "webkit_required=$required"
    echo "webkit_mode=$mode"
    echo "reason=$reason"
    echo "tested_base=${tested_base:-}"
  } >> "$out"
  echo "::notice title=WebKit classifier::webkit_required=$required webkit_mode=$mode -- $reason"
  if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
    {
      echo "## WebKit change classifier (Issue #201 / #207)"
      echo ""
      echo "| webkit_required | webkit_mode | reason |"
      echo "|---|---|---|"
      echo "| \`$required\` | \`$mode\` | $reason |"
      if [ -n "${pr_files:-}" ]; then
        echo ""
        echo "<details><summary>Changed files vs base</summary>"
        echo ""
        # shellcheck disable=SC2016 # literal backticks for Markdown code spans
        printf '%s\n' "$pr_files" | sed 's/^/- `/; s/$/`/'
        echo ""
        echo "</details>"
      fi
    } >> "$GITHUB_STEP_SUMMARY"
  fi
  exit 0
}
failsafe() { emit true "fail-safe: $1" full; }

# $1 = newline-separated file list; sets cls_required / cls_reason.
run_classifier() {
  local result
  result="$(printf '%s\n' "$1" | node "$classifier")" || return 1
  cls_required="$(sed -n 's/^webkit_required=//p' <<<"$result")"
  cls_reason="$(sed -n 's/^reason=//p' <<<"$result")"
  [ "$cls_required" = true ] || [ "$cls_required" = false ]
}

if ! node "$classifier" --self-test; then
  failsafe "classifier self-test failed"
fi

event="${EVENT_NAME:-pull_request}"
if [ "$event" != "pull_request" ]; then
  emit true "event '$event' always runs Full WebKit (post-merge / manual run, no PR diff to classify)" full
fi

# GitHub's PR merge ref is a two-parent commit [base tip, PR head]. Anything else -> unknown,
# which disables evidence reuse (never enables it).
tested_base=""
if [ -n "${MERGE_SHA:-}" ] && [ -n "${HEAD_SHA:-}" ]; then
  read -r _ merge_p1 merge_p2 merge_extra <<<"$(git rev-list --parents -n 1 "$MERGE_SHA" 2>/dev/null)"
  if [ -n "${merge_p2:-}" ] && [ -z "${merge_extra:-}" ] && [ "$merge_p2" = "$HEAD_SHA" ]; then
    tested_base="$merge_p1"
  fi
fi

labels=""
if [ -n "${GH_TOKEN:-}" ] && [ -n "${REPO:-}" ] && [ -n "${PR_NUMBER:-}" ]; then
  labels="$(gh api "repos/$REPO/issues/$PR_NUMBER/labels" --jq '.[].name' 2>/dev/null)" || labels=""
fi
[ -n "$labels" ] || labels="$(printf '%s\n' "${PR_LABELS:-}" | tr ',' '\n')"
if printf '%s\n' "$labels" | grep -qx 'webkit-full'; then
  emit true "label 'webkit-full' forces Full WebKit (no docs-only skip, no draft reduction, no evidence reuse)" full
fi

# Live draft status (falls back to event payload PR_DRAFT; anything other than "true" -> full).
draft_raw=""
if [ -n "${GH_TOKEN:-}" ] && [ -n "${REPO:-}" ] && [ -n "${PR_NUMBER:-}" ]; then
  draft_raw="$(gh api "repos/$REPO/pulls/$PR_NUMBER" --jq '.draft' 2>/dev/null)" || draft_raw=""
fi
[ -n "$draft_raw" ] || draft_raw="${PR_DRAFT:-}"
target_mode=full
if [ "$draft_raw" = "true" ]; then
  target_mode=draft
fi

[ -n "${BASE_SHA:-}" ] && [ -n "${HEAD_SHA:-}" ] || failsafe "BASE_SHA/HEAD_SHA not provided"

merge_base="$(git merge-base "$BASE_SHA" "$HEAD_SHA" 2>/dev/null)" \
  || failsafe "could not compute merge-base of $BASE_SHA and $HEAD_SHA"
pr_files="$(git -c core.quotePath=false diff --name-only --no-renames "$merge_base" "$HEAD_SHA")" \
  || failsafe "git diff against base failed"
run_classifier "$pr_files" || failsafe "classifier returned no decision for the PR diff"

if [ "$cls_required" = false ]; then
  emit false "PR diff vs base is documentation-only: $cls_reason" none
fi
pr_reason="$cls_reason"

if [ -n "${BEFORE_SHA:-}" ] && [ "$BEFORE_SHA" != "$zero_sha" ] && [ "$BEFORE_SHA" != "$HEAD_SHA" ]; then
  if ! git cat-file -e "$BEFORE_SHA^{commit}" 2>/dev/null; then
    git fetch --no-tags --filter=blob:none origin "$BEFORE_SHA" >/dev/null 2>&1 \
      || emit true "$pr_reason (previous head ${BEFORE_SHA:0:7} not fetchable, so its WebKit result cannot be reused)" "$target_mode"
  fi
  inc_files="$(git -c core.quotePath=false diff --name-only --no-renames "$BEFORE_SHA" "$HEAD_SHA")" \
    || emit true "$pr_reason (diff since previous head ${BEFORE_SHA:0:7} failed)" "$target_mode"
  run_classifier "$inc_files" \
    || emit true "$pr_reason (no classifier decision for the diff since ${BEFORE_SHA:0:7})" "$target_mode"

  if [ "$cls_required" = false ]; then
    inc_reason="$cls_reason"
    gates=""
    if [ -n "${GH_TOKEN:-}" ] && [ -n "${REPO:-}" ]; then
      gates="$(gh api "repos/$REPO/commits/$BEFORE_SHA/check-runs?check_name=WebKit%20Gate&filter=latest" \
        --jq '.check_runs[] | select(.app.slug == "github-actions") | "\(.id) \(.conclusion // .status)"' 2>/dev/null)" \
        || gates=""
    fi
    found=""
    while read -r gate_id gate_conclusion; do
      [ -n "${gate_id:-}" ] || continue
      found="${found:+$found, }$gate_conclusion"
      [ "$gate_conclusion" = success ] || continue
      ann_text="$(gh api "repos/$REPO/check-runs/$gate_id/annotations" --jq '.[].message' 2>/dev/null || true)"
      prev_base="$(printf '%s\n' "$ann_text" | grep -o 'tested_base=[0-9a-f]\{40\}' | head -n 1 | cut -d= -f2)"
      prev_level="$(printf '%s\n' "$ann_text" | grep -o 'level=[a-z]\+' | head -n 1 | cut -d= -f2)"
      if [ -z "$tested_base" ] || [ -z "$prev_base" ]; then
        emit true "$pr_reason; docs-only since ${BEFORE_SHA:0:7}, but its tested base is unknown (previous: ${prev_base:-none}, now: ${tested_base:-none}), so its WebKit result cannot be reused" "$target_mode"
      fi
      if [ "$prev_base" != "$tested_base" ]; then
        emit true "$pr_reason; docs-only since ${BEFORE_SHA:0:7}, but the base branch moved (${prev_base:0:7} -> ${tested_base:0:7}), so the new merge result has not been WebKit-tested" "$target_mode"
      fi
      if [ "$target_mode" = full ] && [ "$prev_level" != full ]; then
        emit true "$pr_reason; docs-only since ${BEFORE_SHA:0:7}, but previous WebKit Gate level is '${prev_level:-unknown}' (full required), so its result cannot be reused" full
      fi
      if [ "$target_mode" = draft ] && [ "$prev_level" != full ] && [ "$prev_level" != draft ]; then
        emit true "$pr_reason; docs-only since ${BEFORE_SHA:0:7}, but previous WebKit Gate level is '${prev_level:-unknown}' (draft or full required), so its result cannot be reused" draft
      fi
      emit false "only documentation changed since ${BEFORE_SHA:0:7} ($inc_reason), whose WebKit Gate (level=${prev_level:-unknown}) already succeeded on the same base ${tested_base:0:7} -- reusing that WebKit evidence" none
    done <<<"$gates"
    emit true "$pr_reason; docs-only since ${BEFORE_SHA:0:7} but it has no successful WebKit Gate to reuse (found: ${found:-none})" "$target_mode"
  fi
fi

if [ "$target_mode" = draft ]; then
  emit true "$pr_reason (Draft PR: running reduced 2-shard WebKit; full 8-shard suite runs after Ready)" draft
fi
emit true "$pr_reason" full

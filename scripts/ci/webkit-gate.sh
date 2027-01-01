#!/usr/bin/env bash
# Issue #201 / #207 Phase 2A: "WebKit Gate" decision for .github/workflows/e2e-webkit.yml.
#
# Moved out of the workflow's inline `run:` so the truth table is testable
# (scripts/ci/test-webkit-ci.sh). Exit status IS the gate: 0 = PASS, non-zero = FAIL.
#
#   classify ok & webkit_required=false:  webkit skipped -> PASS; ran & succeeded -> PASS;
#                                          anything else -> FAIL
#   otherwise (required, or classify failed / output not true|false -> fail-safe required):
#       webkit (aggregate of ALL matrix shards) must be `success` AND the shard evidence must
#       verify (scripts/ci/webkit-shard-evidence.mjs verify): every required project present,
#       shards 1..N each exactly once, every listed test ran exactly once and passed, both
#       viewports listed the same tests. failure / cancelled / skipped / missing evidence -> FAIL.
#       S2: every FAIL is labelled where the evidence allows -- FAIL-INFRA (install/setup failure or
#       timeout, missing/cancelled shard) vs FAIL-TEST (Playwright test failure). The label never
#       changes the exit status: both are FAIL (fail-closed).
#
# Env: CLASSIFY_RESULT, WEBKIT_REQUIRED, WEBKIT_MODE (full|draft|none; default full),
#      REASON, WEBKIT_RESULT, WEBKIT_DRAFT_RESULT (default skipped), TESTED_BASE,
#      EVIDENCE_DIR (downloaded webkit-evidence-* artifacts),
#      REQUIRED_PROJECTS (default: "webkit-390x844 webkit-360x800"),
#      DRAFT_REQUIRED_PROJECTS (default: "webkit-390x844").
set -uo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
evidence_tool="$here/webkit-shard-evidence.mjs"
projects="${REQUIRED_PROJECTS:-webkit-390x844 webkit-360x800}"
draft_projects="${DRAFT_REQUIRED_PROJECTS:-webkit-390x844}"
CLASSIFY_RESULT="${CLASSIFY_RESULT:-}"
WEBKIT_REQUIRED="${WEBKIT_REQUIRED:-}"
WEBKIT_MODE="${WEBKIT_MODE:-}"
WEBKIT_RESULT="${WEBKIT_RESULT:-}"
WEBKIT_DRAFT_RESULT="${WEBKIT_DRAFT_RESULT:-skipped}"
REASON="${REASON:-}"
evidence_report=""
gate_class=""

if [ "$CLASSIFY_RESULT" = "success" ] && [ "$WEBKIT_REQUIRED" = "false" ]; then
  required=false
  level=none
elif [ "$CLASSIFY_RESULT" = "success" ] && [ "$WEBKIT_REQUIRED" = "true" ] && [ "$WEBKIT_MODE" = "draft" ]; then
  required=true
  level=draft
else
  required=true
  level=full
  if [ "$CLASSIFY_RESULT" != "success" ] || [ "$WEBKIT_REQUIRED" != "true" ]; then
    REASON="fail-safe: classify result=$CLASSIFY_RESULT, webkit_required='$WEBKIT_REQUIRED'"
  fi
fi

if [ "$level" = "draft" ]; then
  active_result="$WEBKIT_DRAFT_RESULT"
  active_projects="$draft_projects"
  suite_label="Draft WebKit (2 shards)"
else
  active_result="$WEBKIT_RESULT"
  active_projects="$projects"
  suite_label="Full WebKit"
fi

if ! self_test="$(node "$evidence_tool" --self-test 2>&1)"; then
  verdict="FAIL -- shard evidence verifier failed its own self-test"; status=1
  evidence_report="$self_test"
elif [ "$required" = "true" ]; then
  # S2: the evidence is verified even when the matrix did not succeed, only to LABEL the failure.
  # Every FAIL-* verdict exits non-zero: FAIL-INFRA (install/setup/cancelled-or-missing shard) and
  # FAIL-TEST (Playwright test failure) are equally red. Never "infra => green".
  evidence_report="$(node "$evidence_tool" verify --dir "${EVIDENCE_DIR:-}" --projects "$active_projects" 2>&1)"; verify_rc=$?
  classification="$(printf '%s\n' "$evidence_report" | sed -n 's/^Classification: //p' | tail -n 1)"
  if [ "$active_result" = "success" ] && [ "$verify_rc" -eq 0 ]; then
    verdict="PASS -- $suite_label required; all shards passed and coverage verified"; status=0
  elif [ "$active_result" = "success" ]; then
    gate_class="${classification:-FAIL}"
    verdict="FAIL -- every shard job succeeded but shard evidence verification failed (${classification:-unclassified})"; status=1
  elif [ "$active_result" = "failure" ] || [ "$active_result" = "cancelled" ]; then
    # A failed/cancelled matrix can never be PASS, whatever the evidence says.
    case "$classification" in
      PASS|"") label="FAIL"; gate_class=FAIL ;; # evidence looks fine but the job did not succeed (e.g. cancelled): unlabeled FAIL
      *) label="FAIL ($classification)"; gate_class="$classification" ;;
    esac
    case "$classification" in
      *FAIL-INFRA*) detail="install/setup problem or missing shard; not a test assertion failure by itself" ;;
      *FAIL-TEST*) detail="Playwright test failure" ;;
      *) detail="see shard evidence" ;;
    esac
    verdict="$label -- $suite_label required but the shard matrix result is '$active_result' ($detail)"; status=1
  else
    verdict="FAIL -- $suite_label required but the shard matrix result is '$active_result'"; status=1
  fi
else
  # Not required: both matrices should be skipped (or passed if somehow triggered). Any non-skipped/non-success fails.
  if { [ "$WEBKIT_RESULT" = "skipped" ] || [ "$WEBKIT_RESULT" = "success" ]; } \
    && { [ "$WEBKIT_DRAFT_RESULT" = "skipped" ] || [ "$WEBKIT_DRAFT_RESULT" = "success" ]; }; then
    if [ "$WEBKIT_RESULT" = "skipped" ] && [ "$WEBKIT_DRAFT_RESULT" = "skipped" ]; then
      verdict="PASS -- WebKit safely skipped (not required)"; status=0
    else
      verdict="PASS -- WebKit not required, ran and passed anyway"; status=0
    fi
  else
    verdict="FAIL -- WebKit not required but ran with result full='$WEBKIT_RESULT' draft='$WEBKIT_DRAFT_RESULT'"; status=1
  fi
fi

# S2: machine-readable class of the verdict: PASS | FAIL-INFRA | FAIL-TEST | FAIL-INFRA+FAIL-TEST | FAIL | ...
if [ -z "$gate_class" ]; then
  if [ "$status" -eq 0 ]; then gate_class=PASS; else gate_class=FAIL; fi
fi
summary="${GITHUB_STEP_SUMMARY:-/dev/stdout}"
{
  echo "## WebKit Gate"
  echo ""
  echo "| classify | webkit_required | level | webkit shards | gate |"
  echo "|---|---|---|---|---|"
  echo "| $CLASSIFY_RESULT | $required | $level | $active_result | $verdict |"
  echo ""
  echo "Reason: $REASON"
  echo ""
  echo "gate_class=$gate_class"
  if [ -n "$evidence_report" ]; then
    echo ""
    echo "### Shard evidence"
    echo ""
    echo "$evidence_report"
  fi
} >> "$summary"

if [ "$status" -eq 0 ]; then
  # tested_base and level are read back by the next push's classify job (evidence reuse is only
  # allowed when the base is unchanged and level satisfies the target mode) -- keep both tokens intact.
  echo "::notice title=WebKit Gate::$verdict. tested_base=${TESTED_BASE:-unknown} level=$level. $REASON"
else
  echo "::error title=WebKit Gate::[$gate_class] $verdict. $REASON"
fi
exit "$status"

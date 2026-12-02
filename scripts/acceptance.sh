#!/usr/bin/env bash
# Run inside the disposable application environment. test_api resets its test DB.
set -eu
case "${DATABASE_URL##*/}" in
  carbonspeed_test_ops_*) ;;
  *) echo '需要独立的 carbonspeed_test_ops_ 测试库' >&2; exit 2 ;;
esac
cd "$(dirname "$0")/.."
export PYTHONPATH="$PWD:$PWD/algorithm_pkg"
export PYTHONUNBUFFERED=1
failure=0
for suite in api document_media enterprise_integrity inventory_close enterprise_operations enterprise_controls run_evidence scenario_delivery; do
  echo ">>> $suite"
  if ! python "tests/test_$suite.py"; then
    failure=1
  fi
done
python -m unittest discover -s tests -p 'test_*_unit.py' || failure=1
(cd algorithm_pkg && python -m unittest discover -s tests) || failure=1
exit "$failure"

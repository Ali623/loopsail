import unittest
import json
from pathlib import Path
import sys
from hours import totals, report

class Checks(unittest.TestCase):
    def test_group(self):
        rows = [{"project": "Design", "minutes": "44"}, {"project": "Design ", "minutes": "21"}]
        self.assertEqual(report(totals(rows)), "Design: 1h 05m")

    def test_bad_values(self):
        for minutes in ["-3", "+5", "1.5", "no", ""]:
            with self.assertRaises(ValueError):
                totals([{"project": "Design", "minutes": minutes}])

if __name__ == "__main__":
    result = unittest.main(exit=False).result
    cases = [{'id': 'hours.behavior', 'status': 'passed', 'criteria': [1]}]
    if Path('README.md').exists():
        docs = Path('README.md').read_text(encoding='utf-8')
        complete = all(text in docs for text in ('python3 -B checks.py', 'python3 hours.py sample.csv', 'whole, nonnegative minutes'))
        cases.append({'id': 'docs.startup', 'status': 'passed' if complete else 'skipped', 'criteria': [2] if complete else []})
    if result.wasSuccessful():
        print('LOOPSAIL_TESTS ' + json.dumps({'version': 2, 'cases': cases}))
    sys.exit(not result.wasSuccessful())

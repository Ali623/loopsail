import unittest
from hours import totals, report

class Checks(unittest.TestCase):
    def test_group(self):
        rows = [{"project": "Design", "minutes": "44"}, {"project": "Design ", "minutes": "21"}]
        self.assertEqual(report(totals(rows)), "Design: 1h 05m")

    def test_bad_values(self):
        for minutes in ["-3", "no", ""]:
            with self.assertRaises(ValueError):
                totals([{"project": "Design", "minutes": minutes}])

if __name__ == "__main__":
    unittest.main()

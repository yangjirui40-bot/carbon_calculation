"""Focused checks for the decision dashboard's non-predictive reference line."""
import unittest

from app.services.dashboard_trend import month_index, run_rate_reference


class DashboardTrendUnitTests(unittest.TestCase):
    def test_reference_uses_three_real_consecutive_months(self):
        points = [
            {"period": "2026-10", "total": 300},
            {"period": "2026-11", "total": 200},
            {"period": "2026-12", "total": 100},
        ]
        self.assertEqual(run_rate_reference(points, 6), [
            {"period": "2027-01", "total": 200},
            {"period": "2027-02", "total": 200},
            {"period": "2027-03", "total": 200},
        ])

    def test_missing_month_never_becomes_zero(self):
        points = [
            {"period": "2026-08", "total": 100},
            {"period": "2026-10", "total": 200},
            {"period": "2026-11", "total": 300},
        ]
        self.assertEqual(run_rate_reference(points, 6), [])
        self.assertEqual(run_rate_reference(points[-2:], 6), [])

    def test_reference_horizon_and_calendar_validation(self):
        points = [{"period": f"2026-{month:02d}", "total": 400} for month in (1, 2, 3)]
        self.assertEqual(len(run_rate_reference(points, 99)), 3)
        self.assertEqual(run_rate_reference(points, -1), [])
        self.assertIsNone(month_index("2026-13"))


if __name__ == "__main__":
    unittest.main()

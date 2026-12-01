"""Factor definitions must be usable by the same accounting engine that stores them."""
import unittest

from algorithm_pkg.models.core import CalculationError, calculate_record, validate_factor_compatibility


class FactorDefinitionTests(unittest.TestCase):
    def test_gasoline_activity_uses_supplied_documented_factor(self):
        factor = {"factor_id": "TEST_PETROL", "category": "gasoline_combustion", "scope": "scope1",
                  "value": 2.0, "unit": "kgCO2e/L", "version": "test-only", "is_demo": True}
        validate_factor_compatibility(factor)
        result = calculate_record({"id": "TEST-1", "category": "gasoline_combustion", "scope": "scope1",
                                   "factor_id": "TEST_PETROL", "review_status": "confirmed", "unit": "L",
                                   "quantity": 12, "period": "2026-11"}, {"TEST_PETROL": factor})
        self.assertEqual(result["emissions_kgco2e"], 24)

    def test_unsupported_or_mismatched_factor_is_rejected(self):
        base = {"factor_id": "TEST", "category": "scope3_06", "scope": "scope3",
                "value": 1.0, "unit": "kgCO2e/pkm", "version": "test-only"}
        validate_factor_compatibility(base)
        for change in ({"scope": "scope1"}, {"unit": "kgCO2e/LBS"}, {"category": "unknown"}):
            with self.subTest(change=change), self.assertRaises(CalculationError):
                validate_factor_compatibility({**base, **change})


if __name__ == "__main__":
    unittest.main()

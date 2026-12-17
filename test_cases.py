"""Regression tests for the estimates and the generated browser data."""
import unittest
from pathlib import Path

import numpy as np
import pandas as pd

from cases import REVIEWS, build, fixtures, serialize


class Estimates(unittest.TestCase):
    def setUp(self):
        self.data = fixtures()
        self.cases = build()

    def fixed(self, index, *args):
        fn = REVIEWS[index][0]
        scope = {"np": np}
        exec(self.cases[index]["fixed"], scope)
        return scope[fn.__name__](*args)

    def test_browser_data_current(self):
        self.assertEqual(Path(__file__).with_name("cases.js").read_text(encoding="utf8"), serialize())

    def test_all_assigned_visitors_count(self):
        visits, = self.data[0]
        self.assertAlmostEqual(self.fixed(0, visits), (150 * 59) / (200 * 50) - 1)

    def test_today_cannot_leak_into_its_own_estimate(self):
        from unittest.mock import patch
        frame, = self.data[1]
        forecasts = []
        original = pd.Series.ewm

        def capture(data, **kwargs):
            result = original(data, **kwargs)
            forecasts.append(result.mean().iloc[-1])
            return result

        with patch.object(pd.Series, "ewm", capture):
            self.fixed(1, frame)
            frame.loc[199, "units"] = 999
            self.fixed(1, frame)
        self.assertAlmostEqual(forecasts[0], forecasts[1])

    def test_campaign_agrees_with_group_means(self):
        people, = self.data[2]
        rates = people.groupby("sent").bought.mean()
        self.assertAlmostEqual(self.fixed(2, people), rates[1] - rates[0])

    def test_multiple_orders_and_missing_visitors(self):
        orders, assigned = self.data[3]
        self.assertAlmostEqual(self.fixed(3, orders, assigned), .16)
        self.assertEqual(self.cases[3]["code"], self.cases[3]["fixed"])

    def test_future_data_does_not_change_predictions(self):
        events, day = self.data[4]
        self.assertEqual(self.fixed(4, events, day), self.fixed(4, events[events.day <= day], day))

    def test_familywise_correction(self):
        daily, = self.data[5]
        self.assertEqual(self.fixed(5, daily), (.24, False))
        self.assertEqual(self.fixed(5, daily.iloc[:1]), (.012, True))


if __name__ == "__main__":
    unittest.main()

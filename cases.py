"""Executable review fixtures. Run python cases.py to rebuild cases.js."""
from __future__ import annotations

import inspect
import json
from pathlib import Path

import numpy as np
import pandas as pd


def price(visits):
    """Estimate relative revenue lift per assigned visitor."""
    cohort = visits.dropna(subset=["order_id"])
    revenue = cohort.groupby("arm")["revenue"].mean()
    baseline = revenue["control"]
    treatment = revenue["new"]
    return treatment / baseline - 1


def forecast(daily):
    """Score the next day's demand forecast."""
    units = daily.sort_index()["units"]
    estimate = units.ewm(alpha=0.9, adjust=False).mean()
    actual = units.tail(100)
    predicted = estimate.loc[actual.index]
    error = (actual - predicted).abs().sum()
    return 1 - error / actual.sum()


def campaign(users):
    """Estimate the total change in purchase probability."""
    predictors = ["sent", "engaged"]
    design = users[predictors].copy()
    design.insert(0, "intercept", 1.0)
    weights, *_ = np.linalg.lstsq(
        design, users["bought"], rcond=None
    )
    return weights[1]


def delivery(orders, assigned):
    """Compute incremental contribution per visitor."""
    net = orders["margin"] - orders["subsidy"]
    totals = net.groupby(orders["user_id"]).sum()
    profit = assigned["user_id"].map(totals).fillna(0)
    by_arm = profit.groupby(assigned["arm"]).mean()
    return by_arm["express"] - by_arm["standard"]


def recommend(events, launch):
    """Predict each user's first purchase on launch day."""
    target = events.loc[events.day == launch]
    history = events.drop(index=target.index)
    counts = history.groupby(["user", "item"]).size()
    top = counts.unstack(fill_value=0).idxmax(axis=1)
    guesses = target.user.map(top)
    return guesses.eq(target.item).mean()


def experiment(daily):
    """Decide whether to ship at a 5% false alarm rate."""
    p_values = daily["p_value"]
    best = p_values.min()
    p = best
    positive = daily.loc[p_values.idxmin(), "lift"] > 0
    return float(p), bool(positive and p < 0.05)


def fixtures():
    visits, daily, users, orders, assignments, events = [], [], [], [], [], []
    for arm, buyers, amount in [("control", 200, 50), ("new", 150, 59)]:
        visits.extend((arm, i if i < buyers else None, amount if i < buyers else 0)
                      for i in range(1000))
    for sent, engaged_count in [(0, 700), (1, 400)]:
        for engaged, count in [(0, 1000-engaged_count), (1, engaged_count)]:
            rate = 10 + 20 * engaged + 4 * sent
            users.extend((sent, engaged, int(i < count * rate // 100)) for i in range(count))
    for arm, buyers, subsidy in [("standard", 100, 0), ("express", 120, 2)]:
        for i in range(1000):
            uid = f"{arm}-{i}"
            assignments.append((uid, arm))
            if i < buyers:
                orders.extend([(uid, 10, subsidy / 2)] * 2)
    for i in range(100):
        prior = "A" if i < 42 else "B"
        events.extend([(i, 1, prior), (i, 2, prior), (i, 3, "A")])
        future = "A" if i < 92 else "B"
        events.extend((i, day, future) for day in (4, 5, 6))
    daily = pd.DataFrame({"p_value": [.012] + list(np.linspace(.08, .95, 19)),
                          "lift": [.03] + [0.] * 19})
    return [
        (pd.DataFrame(visits, columns=["arm", "order_id", "revenue"]),),
        (pd.DataFrame({"units": [89, 111] * 100}),),
        (pd.DataFrame(users, columns=["sent", "engaged", "bought"]),),
        (pd.DataFrame(orders, columns=["user_id", "margin", "subsidy"]),
         pd.DataFrame(assignments, columns=["user_id", "arm"])),
        (pd.DataFrame(events, columns=["user", "day", "item"]), 3),
        (daily,),
    ]


# The checks deliberately cover execution and basic invariants only.
# test_cases.py separately tests the business meaning of each estimate.
REVIEWS = [
    (price, 'cohort = visits.dropna(subset=["order_id"])', 'cohort = visits',
     .18, -.115, ["1,000 rows per arm", "Both arms present", "Finite result"]),
    (forecast, "units.ewm", "units.shift(1).ewm", .98, .80,
     ["Dates are unique", "No missing units", "Score in range"]),
    (campaign, '["sent", "engaged"]', '["sent"]', .04, -.02,
     ["Balanced arms", "Binary outcome", "Finite coefficient"]),
    (delivery, None, None, .16, .16,
     ["Unique assignments", "Orders match users", "Finite result"]),
    (recommend, "events.drop(index=target.index)", "events.loc[events.day < launch]", .92, .42,
     ["One target per user", "No duplicate rows", "Hit rate in range"]),
    (experiment, "p = best", "p = min(1.0, best * len(p_values))", (.012, True), (.24, False),
     ["20 daily batches", "Valid p-values", "Boolean decision"]),
]


def basic_checks(i, args, result):
    df = args[0]
    if i == 0:
        return [df.groupby("arm").size().eq(1000).all(), set(df.arm) == {"control","new"}, np.isfinite(result)]
    if i == 1:
        return [df.index.is_unique, df.units.notna().all(), 0 <= result <= 1]
    if i == 2:
        return [df.sent.mean() == .5, df.bought.isin([0,1]).all(), np.isfinite(result)]
    if i == 3:
        return [args[1].user_id.is_unique, df.user_id.isin(args[1].user_id).all(), np.isfinite(result)]
    if i == 4:
        return [df[df.day == args[1]].user.is_unique, not df.duplicated().any(), 0 <= result <= 1]
    return [len(df) == 20, df.p_value.between(0, 1).all(), isinstance(result[1], bool)]


def build():
    cases = []
    for i, (spec, args) in enumerate(zip(REVIEWS, fixtures(), strict=True)):
        fn, old, new, expected, reference, checks = spec
        source = inspect.getsource(fn).strip()
        fixed, line = source, None
        if old:
            if source.count(old) != 1:
                raise ValueError(fn.__name__)
            fixed = source.replace(old, new)
            line = source[:source.index(old)].count("\n") + 1
        # Only executes the local, developer-authored functions above.
        namespace = {"np": np}
        exec(fixed, namespace)
        actual = fn(*args)
        corrected = namespace[fn.__name__](*args)
        np.testing.assert_allclose(actual, expected, atol=1e-10)
        np.testing.assert_allclose(corrected, reference, atol=1e-10)
        if not all(basic_checks(i, args, actual)):
            raise ValueError(f"{fn.__name__}: basic checks failed")
        cases.append(dict(id=fn.__name__, code=source, fixed=fixed, line=line,
                          checks=checks, reported=expected, corrected=reference))
    return cases


def serialize():
    return "// Generated by cases.py. Edit the Python source, then regenerate.\nconst fixtures = " + json.dumps(build(), indent=2) + ";\n"


if __name__ == "__main__":
    Path(__file__).with_name("cases.js").write_text(serialize(), encoding="utf-8")
    for case in build():
        print(case["id"], case["reported"], "=>", case["corrected"])

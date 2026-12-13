from app.awards import metrics


def game(code, level=1, errors=0, day=1, attempts=5):
    return dict(code=code, level=level, attempts=attempts, day=day, errors=errors)


def test_categories_and_counts():
    history = [
        game("memory", attempts=3),
        game("sequence", attempts=12),
        game("locations", attempts=9),
        game("math", level=5, errors=1),
        game("logic", level=7),
        game("odd", level=7),
        game("schulte", attempts=6),
        game("color", level=10, attempts=15, errors=1),
    ]
    first = metrics(history)
    assert first["repeat"] == first["days"] == 1
    assert first["variety"] == first["total"] == 8
    assert first["hits"] == 58
    assert first["math_hits"] == 4 and first["color_hits"] == 14
    assert first["flawless"] == first["perfect"] == 6
    assert first["recall"] == first["advanced"] == 3
    assert first["proof"] == 2 and first["clean_tables"] == 1
    assert first["level"] == 10 and first["expert"] == first["formula"] == 0
    assert metrics(history * 2)["triple"] == 0
    assert metrics(history * 3)["triple"] == 8
    second = metrics(history + [game("math", level=10, day=10)])
    assert second["expert"] == second["formula"] == 1
    assert second["days"] == second["repeat"] == 2


def test_separate_days_and_distinct_games():
    data = metrics([game("logic", level=9, day=i * 3) for i in range(7)])
    assert data["days"] == data["perfect"] == data["repeat"] == 7
    assert data["flawless"] == data["advanced"] == data["proof"] == 1
    assert data["recall"] == data["expert"] == data["clean_tables"] == 0

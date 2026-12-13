import pytest

from app.adaptation import next_level, quality, score, target


def row(level, errors=0, seconds=1):
    return dict(level=level, attempts=5, errors=errors, elapsed=seconds * 5000)


@pytest.mark.parametrize(
    "code", ["logic", "memory", "math", "sequence", "locations", "schulte", "odd", "color"]
)
@pytest.mark.parametrize("level", range(1, 11))
def test_bounds(code, level):
    assert next_level(code, level, []) == level
    assert next_level(code, level, [row(level)]) == min(10, level + 1)
    assert next_level(code, level, [row(level, 5)]) == max(1, level - 1)
    assert next_level(code, level, [row(level, 1)]) == level
    assert next_level(code, level, [row(level, 0, 180)]) == level
    assert next_level(code, level, [row(level + 1)]) == level
    assert quality(code, row(level, 0, target(code, level) / 1000)) == 1


def test_weight():
    assert next_level("logic", 4, [row(4), row(4, 4)]) == 4
    assert next_level("math", 2, [row(2, 2), row(2), row(2)]) == 2
    assert next_level("math", 2, [row(2, 4), row(2, 4)]) == 1
    assert score(5, 1, 3) == 240
    assert score(5, 5, 10) == 0


def test_rounding_matches_browser():
    assert score(8, 3, 3) == 189
    assert score(8, 7, 1) == 13

"""Расчёт следующего уровня. Строки истории идут от новых к старым."""

from typing import Literal
from uuid import UUID

from pydantic import AwareDatetime, BaseModel, Field, model_validator


class Session(BaseModel):
    id: UUID
    owner: int
    code: Literal["memory", "math", "logic"]
    level: int = Field(ge=1, le=10)
    started: AwareDatetime
    finished: AwareDatetime
    attempts: int = Field(ge=1, le=100000)
    errors: int = Field(ge=0)
    elapsed: int = Field(gt=0, le=604800000)

    @model_validator(mode="after")
    def consistent(self):
        if self.finished < self.started or self.errors > self.attempts:
            raise ValueError()
        if self.code == "memory":
            if self.attempts - self.errors != self.level + 2:
                raise ValueError()
        elif self.attempts != 5:
            raise ValueError()
        return self


def target(code, level):
    # Время на пару, на полную цепочку или на чтение и решение одной истории.
    return {
        "memory": 4500 + 350 * level,
        "math": 6000 + 1800 * level,
        "logic": 20000 + 5000 * level,
    }[code]


def quality(code, row):
    accuracy = 1 - row["errors"] / row["attempts"]
    pace = min(1, target(code, row["level"]) / max(1, row["elapsed"] / row["attempts"]))
    return 0.8 * accuracy + 0.2 * pace


def next_level(code, current, history):
    if not history or history[0]["level"] != current:
        return current
    # Старые офлайн-партии с другого уровня не должны двигать текущий ещё раз.
    recent = [row for row in history[:3] if row["level"] == current]
    weights = [6, 3, 1][: len(recent)]
    value = sum(w * quality(code, r) for w, r in zip(weights, recent)) / sum(weights)
    last = recent[0]
    accuracy = 1 - last["errors"] / last["attempts"]
    if (
        value >= 0.90
        and accuracy >= 0.85
        and last["elapsed"] <= 1.5 * target(code, current) * last["attempts"]
    ):
        return min(current + 1, 10)
    if value < 0.67 and accuracy < 0.70:
        return max(current - 1, 1)
    return current


def score(attempts, errors, level):
    # Как Math.round в браузере, в том числе для 62,5 процента.
    return ((200 * (attempts - errors) + attempts) // (2 * attempts)) * level

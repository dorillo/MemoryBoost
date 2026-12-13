from collections import Counter


def metrics(history):
    counts = Counter()
    clean, advanced, days = set(), set(), set()
    for row in history:
        counts["total"] += 1
        code = row["code"]
        level = row["level"]
        days.add(row["day"])
        counts[code] += 1
        counts["repeat"] = max(counts["repeat"], counts[code])
        counts["variety"] += counts[code] == 1
        counts["triple"] += counts[code] == 3
        counts["level"] = max(counts["level"], level)
        correct = row["attempts"] - row["errors"]
        counts[code + "_hits"] += correct
        counts["hits"] += correct
        if level >= 7:
            advanced.add(code)
        if not row["errors"]:
            clean.add(code)
            counts["perfect"] += 1
            counts["clean_tables"] += code == "schulte"
            counts["formula"] += code == "math" and level >= 5
            counts["expert"] += level == 10
    counts.update(
        days=len(days),
        advanced=len(advanced),
        flawless=len(clean),
        proof=len(clean & {"logic", "odd"}),
        recall=len(clean & {"memory", "locations", "sequence"}),
    )
    return counts


def badges(conn, uid, *, update=False, preserve=False):
    rows = conn.execute(
        """SELECT code, difficulty_level AS level,attempts,errors_count AS errors,
        (started_at AT TIME ZONE 'Europe/Moscow')::date AS day
        FROM game_sessions JOIN games ON games.id=game_id WHERE user_id=%s""",
        (uid,),
    )
    counts = metrics(rows)
    items = conn.execute(
        """SELECT a.id,code,title,description,category,condition,awarded_at AS awarded
          FROM achievements a LEFT JOIN user_achievements u ON u.achievement_id=a.id AND user_id=%s
          ORDER BY a.id""",
        (uid,),
    ).fetchall()
    for item in items:
        ((key, target),) = item.pop("condition").items()
        item.update(current=min(target, counts[key]), target=target)
        if not update:
            continue
        # Выданные ранее награды сохраняют дату при повторном расчёте.
        if counts[key] >= target and not item["awarded"]:
            conn.execute(
                "INSERT INTO user_achievements(user_id,achievement_id) VALUES(%s,%s) ON CONFLICT DO NOTHING",
                (uid, item["id"]),
            )
        elif not preserve and counts[key] < target and item["awarded"]:
            conn.execute(
                "DELETE FROM user_achievements WHERE user_id=%s AND achievement_id=%s",
                (uid, item["id"]),
            )
    return items

"""Grade 4 Sequence & Series (gr4_sequences): new questions, IPM style.

The lessons write the series as a given line ("24, 41, 58, 75, 92, ...") and mark the jumps with
notes under the commas, so the sequence board (borrowed from gr5_sequences) can animate them. The
types follow the series questions Grade 4 papers ask: the next number (equal or growing jumps, or
multiplying), a number missing in the middle, a term far along, a sum of an evenly spaced list and
how many numbers a list holds.
"""
from lib import MARK, Q, W, beat, choose, need, pick, slip, wslip


def JN(line, nth, text, place="below"):
    t = {"text": ","}
    if nth > 1:
        t["nth"] = nth
    return {"op": "note", "line": line, "target": t, "text": text, "place": place}


def sgn(d):
    return "+%d" % d if d >= 0 else "−%d" % (-d)


def series(terms):
    return ", ".join(str(t) for t in terms)


def add_split(a, d):
    """'a + d' worked in two friendly steps (tens, then ones), as lines; d may be negative."""
    if abs(d) < 10 or abs(d) % 10 == 0:
        return []
    tens, ones = abs(d) // 10 * 10, abs(d) % 10
    if d > 0:
        return ["%d + %d = %d" % (a, tens, a + tens), "%d + %d = %d" % (a + tens, ones, a + d)]
    return ["%d − %d = %d" % (a, tens, a - tens), "%d − %d = %d" % (a - tens, ones, a + d)]


def go(a, d):
    """'a + d' or 'a − |d|' as a sum to work out (no result)."""
    return "%d %s %d" % (a, "+" if d >= 0 else "−", abs(d))


def step(a, d):
    return "%d %s %d = %d" % (a, "+" if d >= 0 else "−", abs(d), a + d)


def said_step(a, d):
    return "%d %s %d is %d" % (a, "plus" if d >= 0 else "take away", abs(d), a + d)


def times_split(n, d):
    """n × d worked as (tens × d) + (ones × d) when n has both."""
    if n < 10 or n % 10 == 0:
        return []
    t, o = n // 10 * 10, n % 10
    return ["%d × %d = %d" % (t, d, t * d), "%d × %d = %d" % (o, d, o * d)]


# ── S1: next number, equal jumps ─────────────────────────────────────────────

def s1(rng, level, i):
    down = i % 3 == 2
    if level == "Easy":
        d = rng.randint(6, 19)
        a = rng.randint(10, 60)
    else:
        d = rng.randint(13, 98)
        a = rng.randint(100, 700)
    if down:
        a = a + 6 * d
        d = -d
    terms = [a + k * d for k in range(5)]
    need(all(t > 0 for t in terms))
    need(abs(d) % 10 != 0)
    ans = terms[-1] + d
    # Second way: the 6th term straight from the 1st: 5 equal jumps.
    assert a + 5 * d == ans and ans > 0
    dd = abs(d)
    pm = "−" if down else "+"
    wrong = [
        wslip("%d %s 2 × %d" % (terms[-1], pm, dd), "That adds the jump twice: {sum}. One step along the series is one jump of %d." % dd)
        if not down else
        wslip("%d %s 2 × %d" % (terms[-1], pm, dd), "That takes the jump away twice: {sum}. One step along the series is one jump of %d." % dd),
        slip(go(terms[-1], -d), "That goes the other way: {sum}. The series %s, so the next number is %s." % (
            "goes down" if down else "goes up", "smaller" if down else "bigger")),
        wslip("%d %s %d" % (terms[-1], pm, dd + 10), "That takes the jump as %d: {sum}. But %d − %d = %d, so the jump is %d." % (
            dd + 10, max(terms[0], terms[1]), min(terms[0], terms[1]), dd, dd)),
        wslip("%d %s %d" % (terms[-1], pm, dd - 10), "That takes the jump as %d: {sum}. But %d − %d = %d, so the jump is %d." % (
            dd - 10, max(terms[0], terms[1]), min(terms[0], terms[1]), dd, dd)) if dd > 10 else None,
    ]
    q = pick(("s1", i), ["Find the next number in the series: %s, ?", "What comes next? %s, ___", "Which number comes next in the series %s, ...?"])
    q = q % series(terms)
    hints = [
        "Find the jump between neighbours. Is it the same every time?",
        "%d %s %d is the jump. Check it on another pair too." % (max(terms[0], terms[1]), "−", min(terms[0], terms[1])),
        "A similar one: 12, 19, 26, 33 goes up by 7 each time, so next is 40.",
    ]
    steps = [
        "The jump: %d − %d = %d, and %d − %d = %d. The series %s by %d each time." % (
            max(terms[0], terms[1]), min(terms[0], terms[1]), dd, max(terms[1], terms[2]), min(terms[1], terms[2]), dd,
            "goes down" if down else "goes up", dd),
        "Next number: %s." % step(terms[-1], d),
    ]
    sub = lambda x, y: "%d − %d = %d" % (max(x, y), min(x, y), abs(x - y))
    beats = [
        beat("Here is our series: %s, and then a question mark. Let's find the number that belongs there." % series(terms),
             W("g", series(terms) + ", ?", tone="given", label=True)),
        beat("First find the jump. %s %s is %d, and %s %s is %d too." % (
            max(terms[0], terms[1]), "minus " + str(min(terms[0], terms[1])), dd,
            max(terms[1], terms[2]), "minus " + str(min(terms[1], terms[2])), dd),
             W("j1", sub(terms[0], terms[1])), W("j2", sub(terms[1], terms[2])),
             JN("g", 1, sgn(d)), JN("g", 2, sgn(d)), JN("g", 3, sgn(d)), JN("g", 4, sgn(d))),
        beat("Every jump is the same. The series %s by %d each time. So what do we do to %d?" % (
            "goes down" if down else "goes up", dd, terms[-1]),
             ask=choose("%s %d" % ("take away" if down else "add", dd),
                        ["%s %d" % ("add" if down else "take away", dd), "%s %d" % ("take away" if down else "add", 2 * dd)],
                        "One step along is one jump. The series %s, so we %s %d once." % (
                            "goes down" if down else "goes up", "take away" if down else "add", dd))),
    ]
    sp = add_split(terms[-1], d)
    if sp:
        beats.append(beat("Split the jump to make it easy. %s. Then %s." % (
            said_step(terms[-1], (dd // 10 * 10) * (1 if d > 0 else -1)), said_step(terms[-1] + (dd // 10 * 10) * (1 if d > 0 else -1), (dd % 10) * (1 if d > 0 else -1))),
            *[W("p%d" % k, t) for k, t in enumerate(sp)]))
    beats += [
        beat("So the next number is %d." % ans, W("ans", step(terms[-1], d), tone="answer"), MARK("ans", str(ans))),
        beat("Check by going back. %s. That is the last number we were given, so %d fits." % (said_step(ans, -d), ans),
             W("chk", step(ans, -d))),
        beat("For equal jumps: find the jump, check it on two pairs, then make one more jump."),
    ]
    return Q("next-equal-jumps", level, q, (str(ans), "Yes! The jump is %d every time, and %s." % (dd, step(terms[-1], d))),
             wrong, hints, steps, beats, board="sequence")


# ── S2: next number, the jumps grow (or shrink) steadily ─────────────────────

def s2(rng, level, i):
    down = i % 3 == 1
    k = rng.randint(2, 7) if level == "Hard" else rng.randint(1, 4)
    d0 = rng.randint(2, 12)
    shrink = level == "Hard" and i % 2 == 0 and not down
    jumps = [d0 + j * k for j in range(5)]
    if shrink:
        jumps = list(reversed(jumps))
        need(jumps[-1] > 0)
    a = rng.randint(100, 600) if level == "Hard" else rng.randint(10, 150)
    if down:
        a = a + sum(jumps) + rng.randint(5, 40)
        jumps = [-j for j in jumps]
    terms = [a]
    for j in jumps[:4]:
        terms.append(terms[-1] + j)
    nxt = jumps[4]
    ans = terms[-1] + nxt
    need(all(t > 0 for t in terms) and ans > 0)
    # Second way: the differences of the differences are all the same.
    diffs = [terms[j + 1] - terms[j] for j in range(4)]
    second = [diffs[j + 1] - diffs[j] for j in range(3)]
    assert len(set(second)) == 1 and diffs[-1] + second[0] == ans - terms[-1]
    word = "drops" if down else "jumps"
    abs_j = [abs(j) for j in jumps]
    grow = abs_j[1] - abs_j[0]
    skip_j = abs(nxt) + grow          # the jump after the next one (grow < 0 when the jumps shrink)
    near = ans + (1 if ans % 2 else -1)
    wrong = [
        wslip(go(terms[-1], diffs[-1]), "That uses the last %s again: {sum}. The %s change each time, so the next one is %d." % (
            word[:-1], word, abs(nxt))),
        (wslip(go(terms[-1], skip_j if nxt > 0 else -skip_j), "That skips a %s: {sum}. After %d comes %d, not %d." % (
            word[:-1], abs(diffs[-1]), abs(nxt), skip_j)) if skip_j > 0 else None)
        or wslip(go(terms[-1], abs(diffs[-1]) - grow if nxt > 0 else -(abs(diffs[-1]) - grow)),
                 "That makes the %s grow by %d: {sum}. Here the %s get %d smaller each time, so the next one is %d." % (
                     word, abs(grow), word, abs(grow), abs(nxt))),
        wslip(go(terms[-2], nxt), "That starts from %d: {sum}. The new %s starts from the last number, %d." % (terms[-2], word[:-1], terms[-1])),
        ("%d" % near, "Check it: %s, but the next %s is %d." % (
            "%d − %d = %d" % (max(near, terms[-1]), min(near, terms[-1]), abs(near - terms[-1])), word[:-1], abs(nxt))),
    ]
    letter = pick(("s2l", i), ["?", "A", "★"])
    q = pick(("s2", i), ["Find the next number: %s, %s", "Series: %s, %s. Find %s.", "What number comes in place of %s? %s, %s"])
    if q.startswith("Series"):
        q = q % (series(terms), letter, letter)
    elif q.startswith("What"):
        q = q % (letter, series(terms), letter)
    else:
        q = q % (series(terms), letter)
    hints = [
        "The %s are not all the same. Look at the %s themselves." % (word, word),
        "The %s are %s. How do they change?" % (word, ", ".join(str(x) for x in abs_j[:4])),
        "A similar one: 2, 3, 5, 8, 12 has jumps 1, 2, 3, 4, so next is 12 + 5 = 17.",
    ]
    steps = [
        "The %s are %s. Each one is %d %s than the one before." % (word, ", ".join(str(x) for x in abs_j[:4]), abs(grow), "more" if grow > 0 else "less"),
        "So the next %s is %d." % (word[:-1], abs(nxt)),
        "Next number: %s." % step(terms[-1], nxt),
    ]
    beats = [
        beat("Our series is %s, and then %s. Let's find the number that belongs there." % (
            series(terms), {"?": "a question mark", "A": "a letter A", "★": "a star"}[letter]),
             W("g", series(terms) + ", " + letter, tone="given", label=True)),
        beat("The numbers are going %s. Let's see how much they %s each time. The %s are %s." % (
            "down" if down else "up", "drop" if down else "grow", word, ", ".join(str(x) for x in abs_j[:4])),
             *[JN("g", j + 1, sgn(jumps[j])) for j in range(4)]),
        beat("The %s are not the same. So what is the next %s?" % (word, word[:-1]),
             ask=choose(str(abs(nxt)), [str(abs(diffs[-1])), str(2 * abs(nxt) - abs(diffs[-1]))],
                        "Each %s is %d %s than the one before. After %d comes %d." % (
                            word[:-1], abs(grow), "more" if grow > 0 else "less", abs(diffs[-1]), abs(nxt)))),
        beat("The %s %s by %d each time, so the next %s is %d. This is the trap: don't just use %d again." % (
            word, "grow" if grow > 0 else "shrink", abs(grow), word[:-1], abs(nxt), abs(diffs[-1])),
             JN("g", 5, sgn(nxt))),
    ]
    sp = add_split(terms[-1], nxt)
    if sp:
        beats.append(beat("%s. First, %s. Then %s." % (
            said_step(terms[-1], nxt).split(" is ")[0].capitalize(), sp[0].replace("−", "take away").replace("+", "plus").replace("=", "is"),
            sp[1].replace("−", "take away").replace("+", "plus").replace("=", "is")),
            W("p0", sp[0]), W("p1", sp[1])))
    beats += [
        beat("So %s is %d." % ({"?": "the missing number", "A": "A", "★": "the star"}[letter], ans),
             W("ans", step(terms[-1], nxt), tone="answer"), MARK("ans", str(ans))),
        beat("Check the whole chain of %s: %s. It changes steadily, so %d fits." % (word, ", ".join(str(x) for x in abs_j), ans),
             W("chk", "%s: %s" % (word, ", ".join(str(x) for x in abs_j)), label=True)),
        beat("When the jumps are not all the same, look at the jumps themselves. They often have a little pattern of their own."),
    ]
    return Q("next-growing-jumps", level, q, (str(ans), "Yes! The %s go %s, so the next is %d: %s." % (
        word, ", ".join(str(x) for x in abs_j), abs(nxt), step(terms[-1], nxt))),
        wrong, hints, steps, beats, board="sequence")


# ── S3: a term far along, equal jumps ────────────────────────────────────────

def s3(rng, level, i):
    down = i % 4 == 3
    d = rng.randint(3, 9) if level == "Medium" else rng.randint(11, 29)
    n = rng.randint(12, 25) if level == "Medium" else rng.randint(21, 49)
    a = rng.randint(3, 40)
    if down:
        a = (n - 1) * d + rng.randint(5, 60)
        d = -d
    terms = [a + k * d for k in range(5)]
    ans = a + (n - 1) * d
    need(ans > 0 and a != abs(d))
    # Second way: walk the series one term at a time.
    t = a
    for _ in range(n - 1):
        t += d
    assert t == ans
    dd = abs(d)
    cover = (n - 1) * dd
    pm = "−" if down else "+"
    wrong = [
        wslip("%d %s %d × %d" % (a, pm, n, dd), "That makes %d jumps: {sum}. The 1st term is there before any jump, so there are %d jumps." % (n, n - 1)),
        slip("%d × %d" % (n - 1, dd), "That is just the jumps: {sum}. Remember to start from the 1st term, %d." % a),
        wslip("%d %s %d × %d" % (a, pm, n - 2, dd), "That makes one jump too few: {sum}. From the 1st term to the %s there are %d jumps." % (
            "%dth" % n if n % 10 not in (1, 2, 3) or 10 <= n % 100 <= 20 else {1: "%dst", 2: "%dnd", 3: "%drd"}[n % 10] % n, n - 1)),
        wslip("%d %s %d × %d" % (a, pm, n + 1, dd), "That makes %d jumps: {sum}. Count the jumps again: %d − 1 = %d." % (n + 1, n, n - 1)),
    ]
    from lib import ordinal
    nth = ordinal(n)
    word = pick(("s3w", i), ["term", "number"])
    q = pick(("s3", i), ["Find the %s %s of the series: %s, ...", "What is the %s %s in the series %s, ...?", "In the series %s, ... what is the %s %s?"])
    if q.startswith("In"):
        q = q % (series(terms), nth, word)
    else:
        q = q % (nth, word, series(terms))
    hints = [
        "Find the jump. How many jumps take you from the 1st %s to the %s?" % (word, nth),
        "There is 1 fewer jump than %d. Multiply the jumps, then %s the 1st %s." % (n, "take them from" if down else "add", word),
        "A similar one: 5, 8, 11, ... has 9 jumps of 3 to reach the 10th term, so 5 + 27 = 32.",
    ]
    sub = lambda x, y: "%d − %d = %d" % (max(x, y), min(x, y), abs(x - y))
    steps = [
        "The jump is %d each time (%s)." % (dd, sub(terms[0], terms[1])),
        "From the 1st to the %s %s: %d − 1 = %d jumps, covering %d × %d = %d." % (nth, word, n, n - 1, n - 1, dd, cover),
        "%s %s: %s." % (nth.capitalize(), word, "%d − %d = %d" % (a, cover, ans) if down else "%d + %d = %d" % (a, cover, ans)),
    ]
    beats = [
        beat("Our series starts %s, and keeps going. We want the %s %s. That is a long way along!" % (series(terms), nth, word),
             W("g", series(terms) + ", ...", tone="given", label=True), W("g2", "%s %s = ?" % (nth, word), tone="given", label=True)),
        beat("First find the jump. %s is %d, and %s is %d too. So each %s is %d %s than the one before." % (
            sub(terms[0], terms[1]).replace("−", "minus").split(" = ")[0], dd, sub(terms[1], terms[2]).replace("−", "minus").split(" = ")[0], dd,
            word, dd, "less" if down else "more"),
             W("j1", sub(terms[0], terms[1])), W("j2", sub(terms[1], terms[2])),
             JN("g", 1, sgn(d)), JN("g", 2, sgn(d)), JN("g", 3, sgn(d)), JN("g", 4, sgn(d))),
        beat("From the 1st %s to the %s, how many jumps do we make?" % (word, nth),
             ask=choose(str(n - 1), [str(n), str(n + 1)],
                        "The 1st %s is there before any jump. So we make 1 fewer jump than %d." % (word, n))),
        beat("Careful, this is the trap. The 1st %s is there before any jump. So we make 1 fewer jump than %d. That is %d jumps." % (word, n, n - 1),
             W("c1", "%d − 1 = %d" % (n, n - 1)), W("c2", "%d jumps of %d" % (n - 1, dd), label=True)),
    ]
    ts = times_split(n - 1, dd)
    if ts:
        beats.append(beat("%d jumps of %d is a big sum, so split it. %s, and %s." % (
            n - 1, dd, ts[0].replace("×", "times").replace("=", "is"), ts[1].replace("×", "times").replace("=", "is")),
            W("m1", ts[0]), W("m2", ts[1])))
    beats += [
        beat("So %d jumps of %d cover %d." % (n - 1, dd, cover), W("m3", "%d × %d = %d" % (n - 1, dd, cover))),
        beat("The jumps cover %d. What do we do with the %d?" % (cover, cover),
             ask=choose("%s %d" % ("take it from" if down else "add it to", a),
                        ["%s %d" % ("add it to" if down else "take it from", a), "use it as the answer"],
                        "We start at the 1st %s, %d, and the series %s. So we %s." % (
                            word, a, "goes down" if down else "goes up", "take the jumps away" if down else "add the jumps on"))),
        beat("%d %s %d is %d. So the %s %s is %d." % (a, "take away" if down else "plus", cover, ans, nth, word, ans),
             W("ans", "%d %s %d = %d" % (a, "−" if down else "+", cover, ans), tone="answer"), MARK("ans", str(ans))),
        beat("Test the idea on the 5th %s, which we can see. 4 jumps of %d make %d, and %d %s %d is %d. It matches." % (
            word, dd, 4 * dd, a, "take away" if down else "plus", 4 * dd, terms[4]),
             W("t1", "4 × %d = %d" % (dd, 4 * dd)), W("t2", "%d %s %d = %d" % (a, "−" if down else "+", 4 * dd, terms[4]))),
        beat("For a %s far along: find the jump, make 1 fewer jump than the %s number, multiply, then %s." % (
            word, word, "take that from the 1st one" if down else "add the 1st one")),
    ]
    return Q("far-term-equal-jumps", level, q, (str(ans), "Yes! %d jumps of %d make %d, and %d %s %d = %d." % (
        n - 1, dd, cover, a, "−" if down else "+", cover, ans)), wrong, hints, steps, beats, board="sequence")


# ── S4: a term a few places on, jumps change by 1 each time ──────────────────

def s4(rng, level, i):
    from lib import ordinal
    shrink = i % 2 == 0
    k = 1 if i % 3 else 2
    d0 = rng.randint(12, 20) if shrink else rng.randint(3, 9)
    a = rng.randint(10, 80)
    target = rng.randint(8, 10)
    jumps = [d0 - j * k if shrink else d0 + j * k for j in range(target - 1)]
    need(all(j > 0 for j in jumps))
    terms = [a]
    for j in jumps:
        terms.append(terms[-1] + j)
    ans = terms[target - 1]
    # Second way: the 1st term plus the sum of the first (target - 1) jumps.
    assert a + sum(jumps) == ans
    seen = terms[:5]
    nxt = jumps[4:]
    walk = [(terms[4 + j], nxt[j]) for j in range(len(nxt))]
    after = jumps[-1] - k if shrink else jumps[-1] + k
    wrong = [
        slip("%d + %d × %d" % (seen[-1], target - 5, jumps[3]), "That keeps the jump at %d: {sum}. The jumps change by %d each time." % (jumps[3], k)),
        slip("%d + %s" % (seen[-1], " + ".join(str(j) for j in jumps[4:target - 2])),
             "That is the %s term: {sum}. One more jump reaches the %s." % (ordinal(target - 1), ordinal(target))),
        slip("%d + %d" % (ans, after), "That goes one term too far: {sum} is the %s term. Count: %d is the 5th term." % (
            ordinal(target + 1), seen[-1])) if after > 0 else None,
        ("%d" % (ans + 1), "Check it: %d − %d = %d, but the last jump is %d." % (ans + 1, terms[target - 2], jumps[-1] + 1, jumps[-1])),
    ]
    nth = ordinal(target)
    q = pick(("s4", i), ["Find the %s term of the series: %s, ...", "What is the %s number in the series %s, ...?"]) % (nth, series(seen))
    hints = [
        "The jumps are not equal. How do they change?",
        "The jumps are %s. Keep the pattern going, one term at a time." % ", ".join(str(j) for j in jumps[:4]),
        "A similar one: 1, 2, 4, 7, 11 has jumps 1, 2, 3, 4; the 7th term is 11 + 5 + 6 = 22.",
    ]
    steps = [
        "The jumps are %s: each is %d %s than the one before." % (", ".join(str(j) for j in jumps[:4]), k, "less" if shrink else "more"),
        "The next jumps are %s." % ", ".join(str(j) for j in nxt),
        "Walk on from %d (the 5th term): %s." % (seen[-1], ", ".join(step(t, j).split(" = ")[1] for t, j in walk)),
        "So the %s term is %d." % (nth, ans),
    ]
    beats = [
        beat("Our series starts %s. We want the %s term, so first we must find the rule." % (series(seen), nth),
             W("g", series(seen) + ", ...", tone="given", label=True), W("g2", "%s term = ?" % nth, tone="given", label=True)),
        beat("Look at the jumps between neighbours. They are %s." % ", then ".join(str(j) for j in jumps[:4]),
             *[JN("g", j + 1, sgn(jumps[j])) for j in range(4)]),
        beat("The jumps are not the same. So what is happening to them?",
             ask=choose("each jump is %d %s" % (k, "smaller" if shrink else "bigger"),
                        ["they stay the same", "each jump is %d %s" % (k, "bigger" if shrink else "smaller")],
                        "Read the jumps again: %s. Each one is %d %s than the one before." % (
                            ", ".join(str(j) for j in jumps[:4]), k, "less" if shrink else "more"))),
        beat("So the next jumps are %s. Count carefully: %d is the 5th term, so we need %d more jumps to reach the %s." % (
            ", ".join(str(j) for j in nxt), seen[-1], len(nxt), nth),
             W("nj", "next jumps: %s" % ", ".join(str(j) for j in nxt), label=True),
             {"op": "note", "line": "g", "target": {"text": str(seen[-1])}, "text": "5th", "place": "above"}),
    ]
    # walk: all but the last step in pairs, the last as the answer.
    body = walk[:-1]
    for s in range(0, len(body), 2):
        part = body[s:s + 2]
        ops = []
        says = []
        for (t, j) in part:
            lid = "w%d" % (t + j)
            ops.append(W(lid, step(t, j)))
            ops.append({"op": "note", "line": lid, "target": {"text": str(t + j)}, "text": ordinal(terms.index(t + j) + 1), "place": "below"})
            says.append("The %s term is %d plus %d, which is %d." % (ordinal(terms.index(t + j) + 1), t, j, t + j))
        beats.append(beat(" ".join(says), *ops))
    lt, lj = walk[-1]
    beats.insert(len(beats) - 0, beat("One jump is left. Which jump takes us from the %s term to the %s?" % (ordinal(target - 1), nth),
                                      ask=choose(str(lj), [str(nxt[-2]) if len(nxt) > 1 else str(lj + 1), str(jumps[3])],
                                                 "The jumps we listed were %s. We have used all but the last one, %d." % (
                                                     ", ".join(str(j) for j in nxt), lj))))
    beats += [
        beat("%d plus %d is %d. So the %s term is %d." % (lt, lj, ans, nth, ans),
             W("ans", step(lt, lj), tone="answer"), MARK("ans", str(ans))),
        beat("When the jumps change, find how they change. Then walk forward one term at a time, and keep count of which term you are on."),
    ]
    return Q("far-term-changing-jumps", level, q, (str(ans), "Yes! With the jumps %s, the %s term is %d." % (
        ", ".join(str(j) for j in jumps), nth, ans)), wrong, hints, steps, beats, board="sequence")


# ── S5: a number missing in the middle ───────────────────────────────────────

def s5(rng, level, i):
    growing = i % 2 == 0
    if growing:
        k = rng.randint(1, 4)
        d0 = rng.randint(3, 12)
        a = rng.randint(2, 60)
        jumps = [d0 + j * k for j in range(6)]
        terms = [a]
        for j in jumps:
            terms.append(terms[-1] + j)
        gap = 4
    else:
        d = rng.randint(23, 97)
        need(d % 10 != 0)
        a = rng.randint(100, 900)
        down = i % 4 == 1
        if down:
            a = a + 6 * d
            d = -d
        terms = [a + j * d for j in range(6)]
        need(all(t > 0 for t in terms))
        jumps = [d] * 5
        gap = rng.choice([2, 3])
    ans = terms[gap]
    shown = [str(t) for t in terms]
    box = pick(("s5b", i), ["★", "?", "___"])
    shown[gap] = box
    line = ", ".join(shown)
    # Second way: from the right-hand neighbour going backwards.
    assert terms[gap + 1] - jumps[gap] == ans
    prev = terms[gap - 1]
    rj = jumps[gap - 1]
    if growing:
        wrong = [
            slip("%d + %d" % (prev, jumps[gap - 2]), "That uses the last jump again: {sum}. The jumps grow by %d, so the next jump is %d." % (k, rj)),
            slip("%d + %d" % (prev, rj + k), "That jump is too big: {sum}. After %d comes %d." % (jumps[gap - 2], rj)),
            ("%d" % (ans + 2 * k), "Check it: %d − %d = %d, but the next jump is %d. Test it against the numbers after the gap too." % (
                ans + 2 * k, prev, rj + 2 * k, rj)),
            ("%d" % (ans + 1), "Check it: %d − %d = %d, but the next jump is %d." % (ans + 1, prev, rj + 1, rj)),
        ]
    else:
        dd = abs(d)
        pm = "−" if d < 0 else "+"
        wrong = [
            wslip("%d %s 2 × %d" % (prev, pm, dd), "That makes two jumps: {sum}. The missing number is only one jump from %d." % prev),
            wslip(go(prev, -d), "That goes the other way along: {sum}. The series %s." % ("goes down" if d < 0 else "goes up")),
            wslip("%d %s %d" % (prev, pm, dd + 10), "That takes the jump as %d: {sum}. But %d − %d = %d, so the jump is %d." % (
                dd + 10, max(terms[0], terms[1]), min(terms[0], terms[1]), dd, dd)),
            wslip("%d %s %d" % (prev, pm, dd - 10), "That takes the jump as %d: {sum}. But %d − %d = %d, so the jump is %d." % (
                dd - 10, max(terms[0], terms[1]), min(terms[0], terms[1]), dd, dd)),
        ]
    bx = {"★": "the star", "?": "the question mark", "___": "the gap"}[box]
    q = pick(("s5", i), ["Find the missing number: %s", "What number should replace %s in the series %s?", "Which number goes in %s? %s"])
    if q.startswith("What"):
        q = q % ("the star" if box == "★" else ("the question mark" if box == "?" else "the blank"), line)
    elif q.startswith("Which"):
        q = q % ("the blank" if box == "___" else box, line)
    else:
        q = q % line
    if growing:
        hints = [
            "Find the jumps you can see. Are they growing?",
            "The jumps are %s. What comes next?" % ", ".join(str(j) for j in jumps[:3]),
            "A similar one: 1, 3, 6, 10, ?, 21 has jumps 2, 3, 4, so ? = 10 + 5 = 15.",
        ]
        steps = [
            "The jumps are %s: each is %d more than the one before." % (", ".join(str(j) for j in jumps[:3]), k),
            "The next jump is %d, so the missing number is %s." % (rj, step(prev, rj)),
            "Check: %s and %s." % (step(ans, jumps[4]), step(terms[5], jumps[5])),
        ]
        beats = [
            beat("The series is %s, with %s in the middle. This time the hidden number is in the middle." % (
                ", ".join(s for s in shown if s != box).replace(", %d, " % terms[gap + 1], ", then %d, " % terms[gap + 1]) if False else line.replace(box, "a gap"), bx),
                 W("g", line, tone="given", label=True)),
            beat("Find the jumps we can see. %s to %s is %d. %s to %s is %d. %s to %s is %d." % (
                terms[0], terms[1], jumps[0], terms[1], terms[2], jumps[1], terms[2], terms[3], jumps[2]),
                 JN("g", 1, sgn(jumps[0])), JN("g", 2, sgn(jumps[1])), JN("g", 3, sgn(jumps[2]))),
            beat("The jumps are %s. What is the next jump?" % ", ".join(str(j) for j in jumps[:3]),
                 ask=choose(str(jumps[3]), [str(jumps[2]), str(jumps[3] + k)],
                            "Each jump is %d more than the one before. After %d comes %d." % (k, jumps[2], jumps[3]))),
            beat("The jumps grow by %d, so the next one is %d. And %s." % (k, jumps[3], said_step(prev, jumps[3])),
                 JN("g", 4, sgn(jumps[3])), W("s1", step(prev, jumps[3]))),
            beat("Here is the good part. The numbers after the gap let us check. The next jumps should be %d and %d." % (jumps[4], jumps[5]),
                 W("jl", "jumps: %s" % ", ".join(str(j) for j in jumps), label=True)),
            beat("%s. And %s. Both match the series!" % (said_step(ans, jumps[4]).capitalize(), said_step(terms[5], jumps[5])),
                 W("c1", step(ans, jumps[4])), W("c2", step(terms[5], jumps[5]))),
            beat("So %s stands for %d." % (bx, ans), W("ans", "%s = %d" % (box, ans), tone="answer", label=True), MARK("ans", str(ans))),
            beat("A number in the middle has to fit on both sides. Always test your answer against the numbers that come after it."),
        ]
    else:
        dd = abs(d)
        sub = lambda x, y: "%d − %d = %d" % (max(x, y), min(x, y), abs(x - y))
        right_pair = (terms[gap + 1], terms[gap + 2])
        beats = [
            beat("Here are the numbers: %s. Let's find the one that fell out." % line.replace(box, "a gap"),
                 W("g", line, tone="given", label=True)),
            beat("The numbers are going %s. Find the %s from %d to %d. %s is %d." % (
                "down" if d < 0 else "up", "drop" if d < 0 else "jump", terms[0], terms[1],
                sub(terms[0], terms[1]).replace("−", "minus").split(" = ")[0], dd),
                 W("j1", sub(terms[0], terms[1])), JN("g", 1, sgn(d))),
            beat("One pair is not enough to be sure of the rule. Which other pair can we use to check?",
                 ask=choose("%d and %d" % right_pair, ["%d and %d" % (terms[gap - 1], right_pair[0]), "%d and %d" % (terms[0], right_pair[1])],
                            "We need two numbers side by side, with no gap between them, like %d and %d." % right_pair)),
            beat("%s is %d as well. So every %s is %d." % (sub(*right_pair).replace("−", "minus").split(" = ")[0], dd, "drop" if d < 0 else "jump", dd),
                 W("j2", sub(*right_pair))),
        ]
        sp = add_split(prev, d)
        if sp:
            beats.append(beat("Now %s %d. %s first: %s. Then %s." % (
                "take away" if d < 0 else "add", dd, "Take away" if d < 0 else "Add", sp[0].replace("−", "take away").replace("+", "plus").replace("=", "is"),
                sp[1].replace("−", "take away").replace("+", "plus").replace("=", "is")), W("p0", sp[0]), W("p1", sp[1])))
        beats += [
            beat("So the missing number is %d." % ans, W("ans", step(prev, d), tone="answer"), MARK("ans", str(ans))),
            beat("Does it fit after the gap too? %s. Yes, that is the very next number in the list." % said_step(ans, d).capitalize(),
                 W("chk", step(ans, d))),
            beat("So when a number is missing in the middle, use the neighbours you can see to find the jump, and test your answer on both sides."),
        ]
    return Q("missing-middle", level, q, (str(ans), "Yes! %s, and it fits with the numbers after it too." % step(prev, rj)),
             wrong, hints if growing else [
                 "Find the jump from two neighbours you can see.",
                 "Check the jump on a second pair, then make one jump from %d." % prev,
                 "A similar one: 120, 135, ___, 165 has jumps of 15, so ___ = 150.",
             ], steps if growing else [
                 "The jump: %d − %d = %d, and %d − %d = %d." % (max(terms[0], terms[1]), min(terms[0], terms[1]), abs(d),
                                                             max(*terms[gap + 1:gap + 3]), min(*terms[gap + 1:gap + 3]), abs(d)),
                 "Missing number: %s." % step(prev, d),
                 "Check: %s, the next number in the list." % step(ans, d),
             ], beats, board="sequence")


# ── S6: sums of evenly spaced lists ──────────────────────────────────────────

def s6(rng, level, i):
    kind = ["odd", "ends", "ends", "odd", "ends", "ends"][i % 6]
    if kind == "odd":
        n = rng.randint(11, 25)
        ans = n * n
        last = 2 * n - 1
        # Second way: add them all.
        assert sum(range(1, last + 1, 2)) == ans
        q = pick(("s6o", i), ["Find the sum of the first %d odd numbers." % n, "What is 1 + 3 + 5 + ... + %d?" % last])
        given = "Sum of the first %d odd numbers = ?" % n if q.startswith("Find") else "1 + 3 + 5 + ... + %d = ?" % last
        wrong = [
            slip("%d × %d" % (n, n + 1), "That is {sum}. For odd numbers from 1 the sum is the count times itself: %d × %d." % (n, n)),
            slip("%d × %d" % (last, last), "That is {sum}. But %d is the last number, not the count. There are %d odd numbers, so the sum is %d × %d." % (
                last, n, n, n)),
            slip("%d × %d" % (n, n - 1), "That is {sum}. The rule is the count times itself." ),
        ]
        hints = [
            "Start small: 1 + 3, then 1 + 3 + 5. What do you notice?",
            "The sum of the first few odd numbers is the count times itself.",
            "A similar one: 1 + 3 + 5 + 7 + 9 is 5 numbers, so the sum is 5 × 5 = 25.",
        ]
        steps = [
            "1 + 3 = 4 = 2 × 2 and 1 + 3 + 5 = 9 = 3 × 3: the sum is the count times itself.",
            ("There are %d odd numbers (the last is %d)." % (n, last)) if q.startswith("Find") else ("From 1 to %d there are (%d + 1) ÷ 2 = %d odd numbers." % (last, last, n)),
            "Sum = %d × %d = %d." % (n, n, ans),
        ]
        beats = [
            beat("We need to add odd numbers: 1, 3, 5, and so on. Adding them one by one is slow, so let's hunt for a short cut.",
                 W("g", given, tone="given", label=True)),
            beat("Start small. The first 2 odd numbers are 1 and 3. They add to 4, and 4 is 2 times 2.",
                 W("a1", "1 + 3 = 4"), W("a2", "4 = 2 × 2")),
            beat("The first 3 odd numbers are 1, 3 and 5. They add to 9, and 9 is 3 times 3.",
                 W("b1", "1 + 3 + 5 = 9"), W("b2", "9 = 3 × 3")),
            beat("Can you see it coming? What do the first 4 odd numbers add up to?",
                 ask=choose("4 × 4 = 16", ["4 × 5 = 20", "4 × 3 = 12"],
                            "2 odd numbers made 2 times 2. 3 odd numbers made 3 times 3. So 4 odd numbers make 4 times 4.")),
            beat("Yes: 1 plus 3 plus 5 plus 7 is 16. The sum is always the count, multiplied by itself.",
                 W("c1", "1 + 3 + 5 + 7 = 16"), W("c2", "Sum = count × count", label=True)),
        ]
        if not q.startswith("Find"):
            beats.append(beat("How many odd numbers go up to %d? Add 1 and halve it. %d plus 1 is %d, and half of that is %d." % (last, last, last + 1, n),
                              W("n1", "%d + 1 = %d" % (last, last + 1)), W("n2", "%d ÷ 2 = %d" % (last + 1, n))))
        beats.append(beat("So what is the sum of the first %d odd numbers?" % n,
                          ask=choose("%d × %d" % (n, n), ["%d × %d" % (n, n - 1), "%d × %d" % (n, n + 1)],
                                     "The count is %d, and the rule is the count times itself." % n)))
        ts = times_split(n, n)
        if ts:
            beats.append(beat("%d times %d. %s, and %s. Together that makes %d." % (
                n, n, ts[0].replace("×", "times").replace("=", "is"), ts[1].replace("×", "times").replace("=", "is"), ans),
                W("m1", ts[0]), W("m2", ts[1]), W("m3", "%d + %d = %d" % (n // 10 * 10 * n, n % 10 * n, ans))))
        beats += [
            beat("So the odd numbers add up to %d." % ans, W("ans", "%d × %d = %d" % (n, n, ans), tone="answer"), MARK("ans", str(ans))),
            beat("Keep this fact. Add the odd numbers starting from 1, and the total is always the count times itself."),
        ]
        return Q("sum-odd-numbers", level, q, (str(ans), "Yes! %d odd numbers from 1 add up to %d × %d = %d." % (n, n, n, ans)),
                 wrong, hints, steps, beats, board="sequence")
    # kind == "ends": a + (a+d) + ... + last, with an even count
    d = rng.choice([2, 3, 4, 5, 6, 10]) if level != "Hard" else rng.choice([3, 4, 6, 7, 9, 11])
    a = d * rng.randint(1, 4) + (0 if i % 2 else rng.randint(1, d - 1) if d > 1 else 0)
    cnt = rng.choice([10, 12, 14, 16, 18, 20]) if level == "Hard" else rng.choice([6, 8, 10, 12])
    last = a + (cnt - 1) * d
    pair = a + last
    ans = pair * cnt // 2
    assert sum(range(a, last + 1, d)) == ans
    gl = "%d + %d + %d + ... + %d = ?" % (a, a + d, a + 2 * d, last)
    q = pick(("s6e", i), ["Find the sum: %d + %d + %d + ... + %d", "Add up the series %d, %d, %d, ..., %d."]) % (a, a + d, a + 2 * d, last)
    span = last - a
    wrong = [
        slip("%d × %d" % (pair, cnt), "That counts every pair twice: {sum}. There are %d numbers, so %d pairs." % (cnt, cnt // 2)),
        wslip("%d × %d ÷ 2" % (pair, cnt - 1), "That uses %d numbers, the number of jumps: {sum}. Count the numbers again: "
              "%d − %d = %d, %d ÷ %d = %d jumps, so %d numbers." % (cnt - 1, last, a, span, span, d, span // d, cnt))
        or slip("%d × %d" % (cnt // 2 - 1, pair), "That is one pair too few: {sum}. Count the numbers again: "
                "%d − %d = %d, %d ÷ %d = %d jumps, so %d numbers and %d pairs." % (last, a, span, span, d, span // d, cnt, cnt // 2)),
        slip("%d × %d" % (cnt // 2 + 1, pair), "That counts one pair too many: {sum}. There are %d numbers, so %d pairs." % (cnt, cnt // 2)),
        slip("%d × %d" % (cnt // 2, last), "That pairs up the last number only: {sum}. Each pair is first + last = %d." % pair),
    ]
    hints = [
        "First count how many numbers there are. Then pair the first with the last.",
        "%d − %d = %d, and %d ÷ %d = %d jumps, so there is 1 more number than jumps." % (last, a, span, span, d, span // d),
        "A similar one: 2 + 4 + 6 + 8 + 10 + 12 is 6 numbers, 3 pairs of 14, so 42.",
    ]
    steps = [
        "Count: %d − %d = %d, %d ÷ %d = %d jumps, so %d numbers." % (last, a, span, span, d, span // d, cnt),
        "Pair the ends: %d + %d = %d. %d numbers make %d pairs." % (a, last, pair, cnt, cnt // 2),
        "Sum = %d × %d = %d." % (cnt // 2, pair, ans),
    ]
    beats = [
        beat("We must add %d, %d, %d, and so on, all the way to %d. First question: how many numbers are we adding?" % (a, a + d, a + 2 * d, last),
             W("g", gl, tone="given", label=True)),
        beat("The jump is %d each time. From %d to %d is %d, and %d divided by %d is %d jumps." % (d, a, last, span, span, d, span // d),
             W("c1", "%d − %d = %d" % (last, a, span)), W("c2", "%d ÷ %d = %d" % (span, d, span // d))),
        beat("%d jumps. So how many numbers are in the list?" % (span // d),
             ask=choose(str(cnt), [str(cnt - 1), str(cnt + 1)],
                        "The first number is there before any jump, so there is 1 more number than jumps.")),
        beat("There is 1 more number than jumps, so we have %d numbers." % cnt, W("c3", "%d + 1 = %d" % (span // d, cnt))),
        beat("Now pair the ends. %d and %d make %d. %d and %d make %d as well. Every pair makes %d." % (
            a, last, pair, a + d, last - d, pair, pair),
             W("p1", "%d + %d = %d" % (a, last, pair)), W("p2", "%d + %d = %d" % (a + d, last - d, pair))),
        beat("We have %d numbers. How many pairs do they make?" % cnt,
             ask=choose(str(cnt // 2), [str(cnt), str(cnt * 2)],
                        "Each pair uses 2 numbers, so %d numbers make %d pairs." % (cnt, cnt // 2))),
        beat("Careful here: %d numbers make %d pairs, not %d pairs. Counting each pair twice is the classic slip." % (cnt, cnt // 2, cnt),
             W("h1", "%d ÷ 2 = %d" % (cnt, cnt // 2))),
        beat("%d pairs of %d make %d. So the sum is %d." % (cnt // 2, pair, ans, ans),
             W("ans", "%d × %d = %d" % (cnt // 2, pair, ans), tone="answer"), MARK("ans", str(ans))),
        beat("For a long, evenly spaced sum: count the numbers, pair the ends, and multiply the pair total by the number of pairs."),
    ]
    return Q("sum-evenly-spaced", level, q, (str(ans), "Yes! %d numbers make %d pairs of %d, and %d × %d = %d." % (
        cnt, cnt // 2, pair, cnt // 2, pair, ans)), wrong, hints, steps, beats, board="sequence")


# ── S7: multiplying patterns ─────────────────────────────────────────────────

def s7(rng, level, i):
    r = [2, 3, 4, 5, 3, 2][i % 6]
    a = rng.randint(2, 9) if r > 2 else rng.randint(3, 25)
    cnt = 5 if r <= 3 else 4
    terms = [a * r ** k for k in range(cnt)]
    ans = terms[-1] * r
    need(ans < 5000)
    # Second way: each term divided by the one before gives the same number.
    assert all(terms[k + 1] // terms[k] == r and terms[k + 1] % terms[k] == 0 for k in range(cnt - 1))
    assert ans // r == terms[-1]
    jumps = [terms[k + 1] - terms[k] for k in range(cnt - 1)]
    wrong = [
        slip("%d + %d" % (terms[-1], jumps[-1]), "That adds the last jump, %d, again: {sum}. The jumps keep changing; each number is %d times the one before." % (
            jumps[-1], r)),
        slip("%d + %d" % (terms[-1], r), "That adds %d: {sum}. Here we multiply by %d each time." % (r, r)),
        slip("%d × %d" % (terms[-1], r + 1), "That multiplies by %d: {sum}. Check: %d × %d = %d, so the rule is times %d." % (r + 1, terms[0], r, terms[1], r)),
    ]
    q = pick(("s7", i), ["Find the next number: %s, ?", "What comes next in the pattern %s, ...?"]) % series(terms)
    hints = [
        "The jumps keep changing. Try dividing a number by the one before it.",
        "%d × ? = %d. Does the same rule work for the next pair?" % (terms[0], terms[1]),
        "A similar one: 5, 10, 20, 40 doubles each time, so next is 80.",
    ]
    steps = [
        "The jumps (%s) are not equal, so try multiplying." % ", ".join(str(j) for j in jumps),
        "%d × %d = %d and %d × %d = %d: each number is %d times the one before." % (terms[0], r, terms[1], terms[1], r, terms[2], r),
        "Next: %d × %d = %d." % (terms[-1], r, ans),
    ]
    rword = {2: "doubling", 3: "times 3", 4: "times 4", 5: "times 5"}[r]
    beats = [
        beat("Look at these numbers. %s. They grow fast! One more is hiding at the end." % series(terms),
             W("g", series(terms) + ", ?", tone="given", label=True)),
        beat("Let's try the jumps first. They are %s. The jump changes, so this is not a plain adding pattern." % ", then ".join(str(j) for j in jumps[:3]),
             *[JN("g", k + 1, sgn(jumps[k])) for k in range(min(3, len(jumps)))]),
        beat("The jumps did not help. So let's think about multiplying. Which rule works for every step?",
             ask=choose("multiply by %d" % r, ["add %d" % jumps[0], "multiply by %d" % (r + 1)],
                        "%d times %d is %d, and %d times %d is %d. The same rule works every time: multiply by %d." % (
                            terms[0], r, terms[1], terms[1], r, terms[2], r))),
        beat("%d times %d is %d. %d times %d is %d. Each number is %d times the one before%s." % (
            terms[0], r, terms[1], terms[1], r, terms[2], r, ", so the pattern keeps doubling" if r == 2 else ""),
             W("m1", "%d × %d = %d" % (terms[0], r, terms[1])), W("m2", "%d × %d = %d" % (terms[1], r, terms[2]))),
        beat("So we multiply the last number by %d. %d times %d is %d. The next number is %d." % (r, terms[-1], r, ans, ans),
             W("ans", "%d × %d = %d" % (terms[-1], r, ans), tone="answer"), MARK("ans", str(ans))),
        beat("Let's check by going backwards. %d divided by %d takes us back to %d. It fits." % (ans, r, terms[-1]),
             W("chk", "%d ÷ %d = %d" % (ans, r, terms[-1]))),
        beat("So when the jumps keep changing, try multiplying. Find what each number is multiplied by, then do it once more."),
    ]
    _ = rword
    return Q("next-multiplying", level, q, (str(ans), "Yes! Each number is %d times the one before, and %d × %d = %d." % (r, terms[-1], r, ans)),
             wrong, hints, steps, beats, board="sequence")


# ── S8: how many numbers in the list ─────────────────────────────────────────

def s8(rng, level, i):
    d = rng.randint(3, 9)
    a = rng.randint(2, 30)
    cnt = rng.randint(25, 70)
    last = a + (cnt - 1) * d
    span = last - a
    # Second way: count them.
    assert len(range(a, last + 1, d)) == cnt
    wrong = [
        slip("%d ÷ %d" % (span, d), "That is the number of jumps: {sum}. The first number is there before any jump, so add 1."),
        ("%d" % (cnt + 1), "Check it: %d numbers have %d − 1 = %d jumps, but %d ÷ %d = %d jumps." % (cnt + 1, cnt + 1, cnt, span, d, cnt - 1)),
        wslip("%d ÷ %d" % (last, d), "That divides the last number by %d: {sum}. Count the jumps from the first number, %d, instead." % (d, a)),
        slip("%d − 1" % (cnt - 1), "That takes 1 away from the %d jumps: {sum}. There is 1 more number than jumps, so add 1." % (cnt - 1)),
    ]
    q = pick(("s8", i), ["How many numbers are there in the list %d, %d, %d, ..., %d?", "How many terms does the series %d, %d, %d, ..., %d have?"]) % (
        a, a + d, a + 2 * d, last)
    hints = [
        "Find the jump. How far is it from the first number to the last?",
        "Divide that distance by the jump to count the jumps. Then think: jumps or numbers?",
        "A similar one: 5, 8, 11, ..., 20 is 15 ÷ 3 = 5 jumps, so 6 numbers.",
    ]
    steps = [
        "The jump is %d. From %d to %d: %d − %d = %d." % (d, a, last, last, a, span),
        "%d ÷ %d = %d jumps." % (span, d, cnt - 1),
        "There is 1 more number than jumps: %d + 1 = %d." % (cnt - 1, cnt),
    ]
    gl = "%d, %d, %d, ..., %d" % (a, a + d, a + 2 * d, last)
    beats = [
        beat("Our list goes %d, %d, %d, and on up to %d. We must count the numbers without writing them all." % (a, a + d, a + 2 * d, last),
             W("g", gl, tone="given", label=True)),
        beat("The jump is %d each time." % d, JN("g", 1, sgn(d)), JN("g", 2, sgn(d))),
        beat("From %d to %d is a distance of %d." % (a, last, span), W("s1", "%d − %d = %d" % (last, a, span))),
        beat("Each jump covers %d. So %d divided by %d is %d jumps." % (d, span, d, cnt - 1), W("s2", "%d ÷ %d = %d" % (span, d, cnt - 1))),
        beat("%d jumps. How many numbers is that?" % (cnt - 1),
             ask=choose(str(cnt), [str(cnt - 1), str(cnt + 1)],
                        "Think of 3 numbers: they have only 2 jumps between them. There is always 1 more number than jumps.")),
        beat("There is always 1 more number than jumps, because the first number is there before any jump. So there are %d numbers." % cnt,
             W("ans", "%d + 1 = %d" % (cnt - 1, cnt), tone="answer"), MARK("ans", str(cnt))),
        beat("Check with a small list: 2, 4, 6 has 2 jumps and 3 numbers. The same idea gives %d here." % cnt),
        beat("To count a list: distance divided by the jump gives the jumps, and 1 more gives the numbers."),
    ]
    return Q("how-many-numbers", level, q, (str(cnt), "Yes! %d ÷ %d = %d jumps, so %d numbers." % (span, d, cnt - 1, cnt)),
             wrong, hints, steps, beats, board="sequence")


PLAN = [
    (s1, ["Easy", "Medium", "Easy", "Medium"]),
    (s2, ["Medium", "Medium", "Hard", "Hard", "Medium", "Hard", "Hard"]),
    (s3, ["Medium", "Hard", "Medium", "Hard", "Hard", "Medium", "Hard"]),
    (s4, ["Hard", "Hard", "Medium", "Hard", "Medium"]),
    (s5, ["Medium", "Medium", "Hard", "Medium", "Hard", "Medium"]),
    (s6, ["Medium", "Medium", "Hard", "Hard", "Medium", "Hard"]),
    (s7, ["Easy", "Medium", "Medium", "Medium", "Easy"]),
    (s8, ["Hard", "Medium", "Hard"]),
]

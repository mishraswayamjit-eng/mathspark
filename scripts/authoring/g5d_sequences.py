"""Grade 5 Sequences & Series: Easy questions (the Easy round, G5D), computed here.

Types: what is left after a few equal take-aways (a tank, a sack of rice), the next number when
each number is 2 or 3 times the one before, a missing middle term of a 3-digit sequence, the next
number when the gaps grow steadily, the next number when the steps take turns (up, then down),
and the next number of a one-place decimal sequence. Each is one step or a simple two-step, for
the Warm-up step of the Mixed ladder: nothing needs a formula for the nth term or a sum.

Every answer is computed with arithmetic and found a second time by stepping through the terms
one by one, and need() stops the build if the two disagree. Each wrong choice is a slip
(text, note, calc): `calc` is the slip's arithmetic with the question's numbers, recomputed from
the string by the build (examlib.strict_problems).
"""
import re

from fractions import Fraction as F

from examlib import ASK, B, MARK, W, Retry, n, need, person, retry_unless
from examlib import item as _item

NODE = "gr5_sequences"

_NUM = re.compile(r"\d+(?:[.,/]\d+)*")


def _nums(s):
    return {x.replace(",", "") for x in _NUM.findall(s)}


def item(*, q, ans, wrong, **kw):
    """examlib.item, keeping only slips whose note never names a number of the answer."""
    a = _nums(ans)
    seen, kept = {ans}, []
    for w in wrong:
        if w[0] in seen or (_nums(w[1]) & a):
            continue
        seen.add(w[0])
        kept.append(w)
    if len(kept) < 3:
        raise Retry()
    return _item(q=q, ans=ans, wrong=kept, **kw)


def ic(x):
    """A whole number with Indian commas: 968; 2,353; 1,48,650."""
    x = int(x)
    need(x >= 0, "ic takes whole numbers")
    s = str(x)
    if len(s) <= 3:
        return s
    head, tail = s[:-3], s[-3:]
    parts = []
    while len(head) > 2:
        parts.insert(0, head[-2:])
        head = head[:-2]
    if head:
        parts.insert(0, head)
    return ",".join(parts + [tail])


def nth(x):
    return "%d%s" % (x, "th" if 10 <= x % 100 <= 20 else {1: "st", 2: "nd", 3: "rd"}.get(x % 10, "th"))


def digit(x, k):
    return (x // 10 ** k) % 10


# ── 1. What is left after a few equal take-aways (Easy) ─────────────────────

def e_drop(rng, k):
    tpl = "ab"[k % 2]
    if tpl == "a":
        V = rng.randrange(40, 91) * 10
        d = rng.randrange(15, 49)
        m = rng.randrange(4, 7)
    else:
        V = rng.randrange(30, 81) * 10
        d = rng.randrange(25, 75)
        m = rng.randrange(4, 7)
    retry_unless(d % 5 != 0)
    U = m * d
    ans = V - U
    retry_unless(ans >= d)
    left = V
    for _ in range(m):
        left -= d
    need(left == ans, "what is left two ways")
    if tpl == "a":
        q = ("A water tank holds %d litres. Every day %d litres of water are used from it and none is added. "
             "How many litres are left in the tank after %d days?" % (V, d, m))
        unit, say_unit, when = "litres", "litres", "day"
        close = "So %d litres are left in the tank." % ans
    else:
        q = ("A shopkeeper has %d kg of rice. He sells %d kg of it every day. How much rice is left after %d days?" % (V, d, m))
        unit, say_unit, when = "kg", "kilograms", "day"
        close = "So %d kg of rice is left." % ans
    fmt = lambda v: "%s %s" % (ic(v), unit)
    wrong = [
        (fmt(U), "This is how much has gone in %d days, not how much is left. Take it away from the %d at the start." % (m, V),
         "%d × %d" % (m, d)),
        (fmt(V - d), "This takes away only one day's %d. %d days go by, so %d is taken away %d times." % (d, m, d, m),
         "%d − %d" % (V, d)),
        (fmt(V - (m - 1) * d), "This takes %d away one time too few. After %d days it has gone %d times, once for each day." % (d, m, m),
         "%d − (%d − 1) × %d" % (V, m, d)),
    ]
    hints = [
        "The same amount goes every %s, so the amount left goes down by %d each time." % (when, d),
        "Work out how much goes in %d days, then take that away from the %d at the start." % (m, V),
        "A similar one: 300 kg with 40 kg going each day leaves 300 − 3 × 40 = 180 kg after 3 days.",
    ]
    steps = [
        "Each day %d %s go, so the amount left goes down by %d every day." % (d, unit, d),
        "In %d days: %d × %d = %d %s go." % (m, m, d, U, unit),
        "Left = %d − %d = %d." % (V, U, ans),
        close,
    ]
    beats = [
        B("There are %d %s at the start, and %d %s go every day. How much is left after %d days?" % (V, say_unit, d, say_unit, m),
          W("q", "Start %d, take away %d each day: after %d days = ?" % (V, d, m), "given", True),
          W("q2", "%d, %d, %d, …" % (V, V - d, V - 2 * d), label=True)),
        B("How many times is %d taken away by the end of %d days?" % (d, m),
          ask=ASK(["%d" % m, "%d" % (m - 1), "%d" % (m + 1)], 0,
                  "One lot of %d goes each day, so after %d days it has gone %d times." % (d, m, m), rot=k)),
        B("So %d lots of %d go: %d times %d is %d." % (m, d, m, d, U), W("s1", "%d × %d = %d" % (m, d, U))),
        B("Take that from the start: %d minus %d is %d." % (V, U, ans),
          W("s2", "%d − %d = %d" % (V, U, ans)), W("ans", "Left = %d %s" % (ans, unit), "answer", True), MARK("ans", "%d" % ans)),
        B("Check: put back what went, %d plus %d, and we are at the start, %d." % (ans, U, V),
          W("c1", "%d + %d = %d" % (ans, U, V))),
        B("%s Count the days, multiply, then take away." % close.replace("kg", "kilograms")),
    ]
    note = "Yes! %d × %d = %d go, and %d − %d = %d." % (m, d, U, V, U, ans)
    return tpl, item(q=q, ans=fmt(ans), ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("drop", V, d, m))


# ── 2. The next number when each is 2 or 3 times the one before (Easy) ──────

def e_times(rng, k):
    tpl = "ab"[k % 2]
    if tpl == "a":
        r = 3
        a0 = rng.randrange(2, 10)
    else:
        r = 2
        a0 = rng.randrange(11, 41)
    terms = [a0]
    for _ in range(3):
        terms.append(terms[-1] * r)
    t1, t2, t3, t4 = terms
    ans = t4 * r
    need(ans == a0 * r ** 4, "next term two ways")
    gaps = [t2 - t1, t3 - t2, t4 - t3]
    if tpl == "a":
        q = ("Each number in the sequence %d, %d, %d, %d, … is made from the one before it by the same rule. "
             "Which number comes next?" % (t1, t2, t3, t4))
        close = "So the next number is %s." % ic(ans)
        thing = "number"
    else:
        q = ("A story spreads round a school. %d children know it on Monday, %d on Tuesday, %d on Wednesday and %d on Thursday, "
             "and the pattern carries on in the same way. How many children will know it on Friday?" % (t1, t2, t3, t4))
        close = "So %s children will know it on Friday." % ic(ans)
        thing = "day"
    if r == 3:
        wrong = [
            (ic(t4 + gaps[2]), "This adds the last gap, %d, again. The gaps are not equal: each number is 3 times the one before." % gaps[2],
             "%d + (%d − %d)" % (t4, t4, t3)),
            (ic(t4 * 2), "This doubles the last number. Each number is 3 times the one before, not 2 times.", "%d × 2" % t4),
            (ic(t4 + 3), "This adds 3. The numbers are multiplied by 3, not increased by 3.", "%d + 3" % t4),
        ]
    else:
        wrong = [
            (ic(t4 + gaps[2]), "This adds the last gap, %d, again. The gaps double too: each number is 2 times the one before." % gaps[2],
             "%d + (%d − %d)" % (t4, t4, t3)),
            (ic(t4 + 2), "This adds 2. The numbers are multiplied by 2, not increased by 2.", "%d + 2" % t4),
            (ic(t4 * 4), "This doubles twice. Friday comes just one day after Thursday, so double only once.", "%d × 2 × 2" % t4),
        ]
    hints = [
        "Look at the gaps first. If they are not equal, see how each number compares with the one before.",
        "Divide each number by the one before it: %d ÷ %d, then %d ÷ %d." % (t2, t1, t3, t2),
        "A similar one: in 2, 10, 50, 250, each number is 5 times the one before, so the next number is 1,250.",
    ]
    steps = [
        "The gaps are %d, %d and %d: not equal, so the numbers do not go up by adding the same amount." % tuple(gaps),
        "%d × %d = %d, %d × %d = %d and %d × %d = %d: each number is %d times the one before." % (t1, r, t2, t2, r, t3, t3, r, t4, r),
        "Next = %d × %d = %s." % (t4, r, ic(ans)),
        close,
    ]
    choices = ["%d times it" % r, "%d more than it" % r, "%d times it" % (5 - r)]
    beats = [
        B("Here is the pattern: %d, %d, %d, %d. What comes next?" % (t1, t2, t3, t4),
          W("q", "%d, %d, %d, %d, ?" % (t1, t2, t3, t4), "given", True), W("q2", "Next = ?", label=True)),
        B("Look at the gaps: %d, %d and %d. They are not equal, so this is not adding the same amount." % tuple(gaps),
          W("s1", "Gaps: %d, %d, %d" % tuple(gaps), label=True)),
        B("How does each number compare with the one before?",
          ask=ASK(choices, 0, "%d times %d is %d, and %d times %d is %d, so each number is %d times the one before."
                  % (t1, r, t2, t2, r, t3, r), rot=k)),
        B("Yes: %d times %d is %d. So the next is %d times %d, which is %s." % (t3, r, t4, t4, r, ic(ans)),
          W("s2", "%d × %d = %d" % (t3, r, t4)), W("s3", "%d × %d = %d" % (t4, r, ans)),
          W("ans", "Next = %s" % ic(ans), "answer", True), MARK("ans", ic(ans))),
        B("Check: %s divided by %d gives %d back." % (ic(ans), r, t4), W("c1", "%d ÷ %d = %d" % (ans, r, t4))),
        B("%s When the gaps are not equal, try multiplying." % close),
    ]
    note = "Yes! Each number is %d times the one before, and %d × %d = %s." % (r, t4, r, ic(ans))
    return tpl, item(q=q, ans=ic(ans), ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("times", r, a0))


# ── 3. A missing middle term (Easy) ──────────────────────────────────────────

PLACE = {1: "tens", 2: "hundreds"}


def e_missing(rng, k):
    tpl = "ab"[k % 2]  # a: going down, b: going up
    d = rng.randrange(11, 30)
    retry_unless(d % 10 != 0)
    t1 = rng.randrange(150, 900)
    sign = -1 if tpl == "a" else 1
    seq = [t1 + sign * i * d for i in range(5)]
    retry_unless(all(100 <= t <= 999 for t in seq))
    t2, ans, t4 = seq[1], seq[2], seq[3]
    need((t2 + t4) == 2 * ans and ans == t2 + sign * d, "missing term two ways")
    shown = "%d, %d, ?, %d, %d" % (seq[0], t2, t4, seq[4])
    if tpl == "a":
        q = ("One number is missing from this sequence, in which each number is the same amount less than the one before: "
             "%s. What is the missing number?" % shown)
    else:
        q = ("The numbers %s go up by the same amount each time, and one of them is missing. What is the missing number?" % shown)
    # A slip in the one column sum t2 ∓ d: a borrow (going down) or a carry (going up) that is forgotten.
    slips = []
    if tpl == "a":
        br = 0
        for p in range(3):
            da = digit(t2, p) - br
            if da < digit(d, p):
                if p + 1 <= 2 and digit(t2, p + 1) >= 1 and br == 0:
                    slips.append((ic(ans + 10 ** (p + 1)), "This borrows from the %s but forgets to make the %s digit of %d 1 less."
                                  % (PLACE[p + 1], PLACE[p + 1], t2), "%d − %d + %d" % (t2, d, 10 ** (p + 1))))
                br = 1
            else:
                br = 0
        wrong = slips[:1] + [
            (ic(t4 - d), "This is the number after %d. The missing number comes before %d." % (t4, t4), "%d − %d" % (t4, d)),
            (ic(d), "This is the jump between the numbers, not the missing number.", "%d − %d" % (seq[0], t2)),
        ]
    else:
        c = 0
        for p in range(3):
            s_ = digit(t2, p) + digit(d, p) + c
            c = 1 if s_ >= 10 else 0
            if c and p + 1 <= 2:
                slips.append((ic(ans - 10 ** (p + 1)), "This forgets to carry 1 into the %s column when adding %d." % (PLACE[p + 1], d),
                              "%d + %d − %d" % (t2, d, 10 ** (p + 1))))
        wrong = slips[:1] + [
            (ic(t4 + d), "This is the number after %d. The missing number comes before %d." % (t4, t4), "%d + %d" % (t4, d)),
            (ic(d), "This is the jump between the numbers, not the missing number.", "%d − %d" % (t2, seq[0])),
        ]
    retry_unless(slips)
    way, op, said = ("less", "−", "minus") if tpl == "a" else ("more", "+", "plus")
    jump_line = "%d − %d = %d" % (seq[0], t2, d) if tpl == "a" else "%d − %d = %d" % (t2, seq[0], d)
    check_line = "%d − %d = %d" % (t4, seq[4], d) if tpl == "a" else "%d − %d = %d" % (seq[4], t4, d)
    hints = [
        "Find the jump from one number to the next using two numbers that sit side by side.",
        "The jump from %d to %d tells you how much to %s each time." % (seq[0], t2, "take away" if tpl == "a" else "add"),
        ("A similar one: in 700, 675, ?, 625, 600, each number is 25 less than the one before, so the missing number is 650."
         if tpl == "a" else
         "A similar one: in 310, 345, ?, 415, 450, each number is 35 more than the one before, so the missing number is 380."),
    ]
    steps = [
        "The jump is %s." % jump_line,
        "The numbers after the gap agree: %s." % check_line,
        "Missing number = %d %s %d = %d." % (t2, op, d, ans),
        "So the missing number is %d." % ans,
    ]
    beats = [
        B("Each number is the same amount %s than the one before, and one number is missing. What is it?" % way,
          W("q", shown, "given", True), W("q2", "Missing number = ?", label=True)),
        B("First find the jump from the first two numbers: it is %d." % d, W("s1", jump_line)),
        B("The last two numbers have the same jump, so the pattern holds.", W("s2", check_line)),
        B("The missing number comes straight after %d. What do we do to %d?" % (t2, t2),
          ask=ASK(["%s %d" % ("take away" if tpl == "a" else "add", d), "%s %d" % ("add" if tpl == "a" else "take away", d)], 0,
                  "The numbers go %s, so the next one is %d %s." % ("down" if tpl == "a" else "up", d, way), rot=k)),
        B("%d %s %d is %d." % (t2, said, d, ans),
          W("s3", "%d %s %d = %d" % (t2, op, d, ans)), W("ans", "Missing number = %d" % ans, "answer", True), MARK("ans", "%d" % ans)),
        B("Check: one more jump from %d should land on %d." % (ans, t4),
          W("c1", "%d %s %d = %d" % (ans, op, d, t4))),
        B("So the missing number is %d. Find the jump, then step from the number before the gap." % ans),
    ]
    note = "Yes! The jump is %d, and %d %s %d = %d." % (d, t2, op, d, ans)
    return tpl, item(q=q, ans=ic(ans), ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("missing", t1, d, tpl))


# ── 4. The next number when the gaps grow steadily (Easy) ────────────────────

def e_growing(rng, k):
    tpl = "ab"[k % 2]
    t1 = rng.randrange(2, 15)
    g = rng.randrange(1, 6)
    s = rng.choice([2, 3, 4])
    gaps = [g + i * s for i in range(5)]
    terms = [t1]
    for x in gaps[:4]:
        terms.append(terms[-1] + x)
    t5 = terms[4]
    nxt = gaps[4]
    ans = t5 + nxt
    need(ans == t1 + 5 * g + 10 * s and all(gaps[i + 1] - gaps[i] == s for i in range(4)), "next term two ways")
    shown = ", ".join(str(x) for x in terms)
    if tpl == "a":
        q = ("Look at how the gaps between the numbers change in the pattern %s, … and find the number that comes next." % shown)
        unit = "number"
    else:
        name, he, _his, _ = person(rng)
        q = ("%s builds towers of blocks. The towers have %s blocks, and the pattern carries on in the same way. "
             "How many blocks will the next tower have?" % (name, ", ".join(str(x) for x in terms[:4]) + " and %d" % t5))
        unit = "tower"
    last = gaps[3]
    wrong = [
        (ic(t5 + last), "This adds the last gap, %d, again. The gaps grow by %d each time, so the next gap is bigger." % (last, s),
         "%d + (%d − %d)" % (t5, t5, terms[3])),
        (ic(t5 + s), "This adds only %d, the amount the gaps grow by. Add the next gap itself." % s, "%d + %d" % (t5, s)),
        (ic(t5 + g), "This adds the first gap, %d, as if every gap were the same. The gaps grow each time." % g,
         "%d + (%d − %d)" % (t5, terms[1], terms[0])),
    ]
    hints = [
        "Write down the gaps between neighbouring numbers and look at how they change.",
        "The gaps are %d, %d, %d and %d. What will the next gap be?" % tuple(gaps[:4]),
        "A similar one: 1, 2, 4, 7, 11 has gaps 1, 2, 3, 4, so the next gap is 5 and the next number is 16.",
    ]
    steps = [
        "The gaps are %d, %d, %d and %d." % tuple(gaps[:4]),
        "They grow by %d each time, so the next gap is %d + %d = %d." % (s, last, s, nxt),
        "Next number = %d + %d = %d." % (t5, nxt, ans),
        ("So the next number is %d." % ans) if tpl == "a" else ("So the next tower has %d blocks." % ans),
    ]
    beats = [
        B("Here is the pattern: %s. What comes next?" % shown,
          W("q", shown + ", ?", "given", True), W("q2", "Next = ?", label=True)),
        B("Look at the gaps between neighbours. They are %d, %d, %d and %d." % tuple(gaps[:4]),
          W("s1", "Gaps: %d, %d, %d, %d" % tuple(gaps[:4]), label=True)),
        B("How do the gaps change?",
          ask=ASK(["they grow by %d" % s, "they stay the same", "they grow by %d" % (s + 1)], 0,
                  "Each gap is %d more than the one before it." % s, rot=k)),
        B("So the next gap is %d plus %d, which is %d." % (last, s, nxt), W("s2", "%d + %d = %d" % (last, s, nxt))),
        B("Add it to the last number: %d plus %d is %d." % (t5, nxt, ans),
          W("s3", "%d + %d = %d" % (t5, nxt, ans)), W("ans", "Next = %d" % ans, "answer", True), MARK("ans", "%d" % ans)),
        B("Check: the gaps are now %d, %d, %d, %d and %d, still growing by %d each time." % (tuple(gaps) + (s,)),
          W("c1", "%d − %d = %d" % (ans, t5, nxt))),
        B("So the next %s is %d. When the gaps grow, find the next gap first." % (unit, ans)),
    ]
    note = "Yes! The gaps grow by %d, so the next gap is %d, and %d + %d = %d." % (s, nxt, t5, nxt, ans)
    return tpl, item(q=q, ans=ic(ans), ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("grow", t1, g, s))


# ── 5. The next number when the steps take turns (Easy) ─────────────────────

def e_alt(rng, k):
    tpl = "ab"[k % 2]
    t1 = rng.randrange(100, 400)
    up = rng.randrange(15, 41)
    down = rng.randrange(5, up - 4)
    retry_unless(up != 2 * down and up % 10 != 0 and down % 10 != 0)
    terms = [t1]
    for i in range(4):
        terms.append(terms[-1] + (up if i % 2 == 0 else -down))
    t5 = terms[4]
    ans = t5 + up
    need(ans == t1 + 3 * up - 2 * down, "next term two ways")
    shown = ", ".join(str(x) for x in terms)
    if tpl == "a":
        q = ("In the pattern %s, … the numbers go up, then down, then up again, in the same way each time. "
             "What is the next number?" % shown)
        close = "So the next number is %d." % ans
    else:
        name, _he, his, _ = person(rng)
        q = ("%s's score in a game changes in turns: it goes up, then down, then up, and so on, by the same amounts each time. "
             "%s scores, in order, are %s. What will the next score be?" % (name, his.capitalize(), shown))
        close = "So the next score will be %d." % ans
    wrong = [
        (ic(t5 - down), "This goes down by %d again. The steps take turns, and the last one went down, so the next goes up." % down,
         "%d − %d" % (t5, down)),
        (ic(t5 + up - down), "This adds the change over two steps, up %d and down %d together. Only one step comes next." % (up, down),
         "%d + (%d − %d)" % (t5, up, down)),
        (ic(t5 + down), "This goes up by %d. The up steps are %d; %d is the size of the down steps." % (down, up, down),
         "%d + %d" % (t5, down)),
    ]
    hints = [
        "Work out each step from one number to the next: some go up and some go down.",
        "The steps take turns. Look at the last step, from %d to %d, to see which comes next." % (terms[3], t5),
        "A similar one: 50, 58, 55, 63, 60 goes up 8, down 3 in turns, so the next number is 68.",
    ]
    steps = [
        "The steps are up %d, down %d, up %d, down %d: they take turns." % (up, down, up, down),
        "The last step, from %d to %d, went down, so the next step goes up by %d." % (terms[3], t5, up),
        "Next = %d + %d = %d." % (t5, up, ans),
        close,
    ]
    beats = [
        B("The numbers go up and down in turns. What comes next?",
          W("q", shown + ", ?", "given", True), W("q2", "Next = ?", label=True)),
        B("Look at the first two steps: from %d up to %d is %d, and from %d down to %d is %d."
          % (terms[0], terms[1], up, terms[1], terms[2], down),
          W("s1", "%d − %d = %d" % (terms[1], terms[0], up)), W("s2", "%d − %d = %d" % (terms[1], terms[2], down))),
        B("The next two steps are the same: up %d, then down %d." % (up, down),
          W("s3", "%d − %d = %d" % (terms[3], terms[2], up)), W("s4", "%d − %d = %d" % (terms[3], t5, down))),
        B("The last step went down. What is the next step?",
          ask=ASK(["up %d" % up, "down %d" % down, "up %d" % down], 0,
                  "The steps take turns: after a step down comes a step up, and the up steps are %d." % up, rot=k)),
        B("So %d plus %d is %d." % (t5, up, ans),
          W("s5", "%d + %d = %d" % (t5, up, ans)), W("ans", "Next = %d" % ans, "answer", True), MARK("ans", "%d" % ans)),
        B("Check: the step after that would go down by %d again, to %d." % (down, ans - down),
          W("c1", "%d − %d = %d" % (ans, down, ans - down))),
        B("%s When steps take turns, look at the last step." % close),
    ]
    note = "Yes! The last step went down, so the next goes up by %d: %d + %d = %d." % (up, t5, up, ans)
    return tpl, item(q=q, ans=ic(ans), ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("alt", t1, up, down))


# ── 6. The next number of a one-place decimal sequence (Easy) ───────────────

def e_decseq(rng, k):
    tpl = "ab"[k % 2]
    X0 = rng.randrange(11, 60)
    D = rng.randrange(3, 10)
    terms = [F(X0 + i * D, 10) for i in range(4)]
    retry_unless(len({int(t) for t in terms}) >= 3 and all(t.denominator != 1 for t in terms))
    d = F(D, 10)
    t4 = terms[3]
    ans = t4 + d
    need(ans == F(X0 + 4 * D, 10) and ans == terms[0] + 4 * d, "next decimal term two ways")
    retry_unless(ans.denominator != 1)
    shown = ", ".join(n(t) for t in terms)
    if tpl == "a":
        q = ("The numbers %s, … go up by the same amount each time. Which number comes next?" % shown)
        unit, say_unit = "", ""
        close = "So the next number is %s." % n(ans)
    else:
        q = ("A bamboo shoot is measured at the same time each day: %s. It grows by the same amount every day. "
             "How tall will it be on the next day?" % ", ".join("%s m" % n(t) for t in terms))
        unit, say_unit = " m", " metres"
        close = "So it will be %s m tall on the next day." % n(ans)
    fmt = lambda v: "%s%s" % (n(v), unit)
    wrong = [
        (fmt(t4 + D), "This adds %d instead of %s. The jump is %d tenths, not %d ones." % (D, n(d), D, D), "%s + %d" % (n(t4), D)),
        (fmt(t4 + 2 * d), "This adds the jump twice. The next number is only one jump on.", "%s + 2 × %s" % (n(t4), n(d))),
        (fmt(d), "This is the jump between the numbers, not the next number.", "%s − %s" % (n(terms[1]), n(terms[0]))),
    ]
    hints = [
        "Find the jump between two numbers that sit side by side.",
        "The jump is the same each time. Add it to the last number, %s, taking care with the tenths." % n(t4),
        "A similar one: 1.6, 2.5, 3.4, … goes up by 0.9 each time, so the next number is 4.3.",
    ]
    steps = [
        "The jump is %s − %s = %s." % (n(terms[1]), n(terms[0]), n(d)),
        "The other jumps agree: %s − %s = %s and %s − %s = %s." % (n(terms[2]), n(terms[1]), n(d), n(t4), n(terms[2]), n(d)),
        "Next = %s + %s = %s." % (n(t4), n(d), n(ans)),
        close,
    ]
    beats = [
        B("Here are the numbers, each the same jump more than the one before. What comes next?",
          W("q", shown + ", ?", "given", True), W("q2", "Next = ?", label=True)),
        B("First find the jump: %s minus %s is %s." % (n(terms[1]), n(terms[0]), n(d)),
          W("s1", "%s − %s = %s" % (n(terms[1]), n(terms[0]), n(d)))),
        B("The other jumps are the same.",
          W("s2", "%s − %s = %s" % (n(terms[2]), n(terms[1]), n(d))), W("s3", "%s − %s = %s" % (n(t4), n(terms[2]), n(d)))),
        B("When we add %s, which place does the %d go in?" % (n(d), D),
          ask=ASK(["the tenths", "the ones", "the hundredths"], 0,
                  "%s is %d tenths, so the %d is added to the tenths digit." % (n(d), D, D), rot=k)),
        B("So %s plus %s is %s." % (n(t4), n(d), n(ans)),
          W("s4", "%s + %s = %s" % (n(t4), n(d), n(ans))), W("ans", "Next = %s%s" % (n(ans), unit), "answer", True), MARK("ans", n(ans))),
        B("Check: %s minus %s gives %s back." % (n(ans), n(d), n(t4)), W("c1", "%s − %s = %s" % (n(ans), n(d), n(t4)))),
        B("%s Find the jump, then add it, tenths to tenths." % close.replace(" m ", " metres ")),
    ]
    note = "Yes! The jump is %s, and %s + %s = %s." % (n(d), n(t4), n(d), n(ans))
    return tpl, item(q=q, ans=fmt(ans), ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("decseq", X0, D))


TYPES = [
    ("left-after-equal-take-aways", "Easy", 2, e_drop),
    ("times-sequence-next-term", "Easy", 2, e_times),
    ("missing-middle-term", "Easy", 2, e_missing),
    ("growing-gaps-next-term", "Easy", 2, e_growing),
    ("up-and-down-in-turns", "Easy", 2, e_alt),
    ("decimal-sequence-next-term", "Easy", 2, e_decseq),
]

"""Grade 5 Sequences & Series: Easy questions (the Easy round, G5D), computed here.

Types: a term a little way along a sequence that goes up by the same amount (rows of chairs,
weekly savings), which term a given number is, a missing middle term of a 3-digit sequence,
the next number when the gaps grow steadily, the sum 1 + 2 + ... + n (and 2 + 4 + ... + 2n) in a
story, and the sum of the odd numbers up to a given one. Each is one step or a simple two-step.

Every answer is computed with a formula and found a second time by listing the terms (or adding
them one by one), and need() stops the build if the two disagree. Each wrong choice is a slip
(text, note, calc): `calc` is the slip's arithmetic with the question's numbers, recomputed from
the string by the build (examlib.strict_problems).
"""
import re

from examlib import ASK, B, MARK, W, Retry, need, person, retry_unless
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


# ── 1. A term a little way along (Easy) ──────────────────────────────────────

def e_term(rng, k):
    tpl = "ab"[k % 2]
    a0 = rng.randrange(8, 26)
    d = rng.randrange(2, 7)
    m = rng.randrange(9, 16)
    jumps = m - 1
    jd = jumps * d
    ans = a0 + jd
    t = a0
    for _ in range(m - 1):
        t += d
    need(t == ans, "term two ways")
    if tpl == "a":
        q = ("In a school hall, the first row has %d chairs, the second row has %d, the third row has %d, and so on, "
             "with %d more chairs in each row than in the row before. How many chairs are there in row %d?"
             % (a0, a0 + d, a0 + 2 * d, d, m))
        fmt = ic
        start, place, unit = "row 1", "row %d" % m, "chairs"
    else:
        name, he, _his, _ = person(rng)
        q = ("%s saves ₹%d in the first week. Every week after that, %s saves ₹%d more than in the week before. "
             "How much does %s save in week %d?" % (name, a0, he, d, he, m))
        fmt = lambda v: "₹" + ic(v)
        start, place, unit = "week 1", "week %d" % m, "rupees"
    wrong = [
        (fmt(a0 + m * d), "This adds %d jumps of %d. From %s to %s there are only %d − 1 jumps." % (m, d, start, place, m),
         "%d + %d × %d" % (a0, m, d)),
        (fmt(m * d), "This is %d jumps of %d with nothing to start from. Begin with the %d of %s." % (m, d, a0, start),
         "%d × %d" % (m, d)),
        (fmt(jd), "This is only the jumps. Add them to the %d of %s." % (a0, start), "(%d − 1) × %d" % (m, d)),
    ]
    hints = [
        "From %s to %s the amount goes up by %d at every step." % (start, place, d),
        "Count the jumps from %s to %s: there are %d − 1 of them. Add them to the starting %d." % (start, place, m, a0),
        "A similar one: 5, 8, 11, … goes up by 3, so the 10th number is 5 + 9 × 3 = 32.",
    ]
    steps = [
        "%s has %d, and each step adds %d." % (start[:1].upper() + start[1:], a0, d),
        "From %s to %s there are %d − 1 = %d jumps: %d × %d = %d." % (start, place, m, jumps, jumps, d, jd),
        "For %s: %d + %d = %d." % (place, a0, jd, ans),
        ("So row %d has %d chairs." % (m, ans)) if tpl == "a" else ("So %s saves %s in week %d." % (he, fmt(ans), m)),
    ]
    beats = [
        B("It starts at %d and goes up by %d each time. What is it at %s?" % (a0, d, place),
          W("q", "Start %d, add %d each time: %s = ?" % (a0, d, place), "given", True),
          W("q2", "%s, %s, %s, …" % (ic(a0), ic(a0 + d), ic(a0 + 2 * d)), label=True)),
        B("How many jumps of %d are there from %s to %s?" % (d, start, place),
          ask=ASK(["%d" % jumps, "%d" % m, "%d" % (m + 1)], 0,
                  "%s already has its %d. Each step after it is one jump, so there are %d minus 1 jumps." % (start[:1].upper() + start[1:], a0, m), rot=k)),
        B("So there are %d jumps. %d jumps of %d make %d." % (jumps, jumps, d, jd),
          W("s1", "%d − 1 = %d" % (m, jumps)), W("s2", "%d × %d = %d" % (jumps, d, jd))),
        B("Add them to the start: %d plus %d is %d." % (a0, jd, ans),
          W("s3", "%d + %d = %d" % (a0, jd, ans)), W("ans", "%s = %s" % (place[:1].upper() + place[1:], ic(ans)), "answer", True),
          MARK("ans", ic(ans))),
        B("Check backwards: %d take away %d is %d, and %d divided by %d is %d jumps." % (ans, a0, jd, jd, d, jumps),
          W("c1", "%d − %d = %d" % (ans, a0, jd)), W("c2", "%d ÷ %d = %d" % (jd, d, jumps))),
        B("So %s has %d %s. The first term needs no jump, so use one jump fewer than the position." % (place, ans, unit)),
    ]
    note = "Yes! %d − 1 = %d jumps of %d make %d, and %d + %d = %d." % (m, jumps, d, jd, a0, jd, ans)
    return tpl, item(q=q, ans=fmt(ans), ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("term", a0, d, m))


# ── 2. Which term is it? (Easy) ──────────────────────────────────────────────

def e_which(rng, k):
    tpl = "ab"[k % 2]
    a0 = rng.randrange(3, 20)
    d = rng.randrange(3, 10)
    pos = rng.randrange(11, 26)
    retry_unless(a0 % d != 0)  # not a plain list of multiples of d, where one division gives the count
    T = a0 + (pos - 1) * d
    climb = T - a0
    jumps = climb // d
    found = next(i for i in range(1, 200) if a0 + (i - 1) * d == T)
    need(found == pos and jumps + 1 == pos and climb % d == 0, "position two ways")
    if tpl == "a":
        q = ("In the sequence %d, %d, %d, %d, … each number is the same amount more than the one before. "
             "Which term of the sequence is %d?" % (a0, a0 + d, a0 + 2 * d, a0 + 3 * d, T))
        fmt = lambda p: "%s term" % nth(p)
        ask_word = "term"
    else:
        name, he, _his, _ = person(rng)
        q = ("%s puts ₹%d in a piggy bank on day 1 and then ₹%d more every day, so it holds ₹%d after day 2 and ₹%d after day 3. "
             "After which day does it hold ₹%d?" % (name, a0, d, a0 + d, a0 + 2 * d, T))
        fmt = lambda p: "Day %d" % p
        ask_word = "day"
    wrong = [
        (fmt(jumps), "This counts the jumps of %d from %d to %d. The first %s comes before any jump, so add 1." % (d, a0, T, ask_word),
         "(%d − %d) ÷ %d" % (T, a0, d)),
        (fmt(jumps - 1), "This takes 1 away from the jumps. The first %s has no jump before it, so add 1 instead." % ask_word,
         "(%d − %d) ÷ %d − 1" % (T, a0, d)),
        (fmt(climb), "This is how much it grows from %d to %d. Share that into jumps of %d to find the position." % (a0, T, d),
         "%d − %d" % (T, a0)),
    ]
    hints = [
        ("Each term is %d more than the one before, starting from %d." % (d, a0)) if tpl == "a" else
        ("Each day adds ₹%d, starting from ₹%d on day 1." % (d, a0)),
        "Find how many jumps of %d take %d up to %d. The first %s comes before any jump." % (d, a0, T, ask_word),
        "A similar one: in 4, 7, 10, …, 31 = 4 + 9 × 3, so 31 is 9 jumps after the 1st term: the 10th term.",
    ]
    steps = [
        "From %d up to %d is %d − %d = %d." % (a0, T, T, a0, climb),
        "That is %d ÷ %d = %d jumps of %d." % (climb, d, jumps, d),
        "The 1st %s has no jump before it, so %d comes at %s %d + 1 = %d." % (ask_word, T, ask_word, jumps, pos),
        ("So %d is the %s." % (T, fmt(pos))) if tpl == "a" else ("So it holds ₹%d after day %d." % (T, pos)),
    ]
    beats = [
        B("The numbers start at %d and go up by %d each time. Where does %d come?" % (a0, d, T),
          W("q", "Start %d, add %d each time; where is %d?" % (a0, d, T), "given", True), W("q2", "Position = ?", label=True)),
        B("First, how far is it from %d up to %d? %d take away %d is %d." % (a0, T, T, a0, climb), W("s1", "%d − %d = %d" % (T, a0, climb))),
        B("Each jump is %d, so that is %d divided by %d, which is %d jumps." % (d, climb, d, jumps), W("s2", "%d ÷ %d = %d" % (climb, d, jumps))),
        B("Is the position the same as the number of jumps?",
          ask=ASK(["no, it is 1 more", "yes, the same", "no, it is 1 less"], 0,
                  "The first %s is already there before any jump, so the position is one more than the jumps." % ask_word, rot=k)),
        B("So the position is %d plus 1, which is %d." % (jumps, pos),
          W("s3", "%d + 1 = %d" % (jumps, pos)), W("ans", "Position = %d" % pos, "answer", True), MARK("ans", "%d" % pos)),
        B("Check: start at %d and add %d jumps of %d. %d plus %d times %d is %d." % (a0, jumps, d, a0, jumps, d, T),
          W("c1", "%d + %d × %d = %d" % (a0, jumps, d, T))),
        B("So %d is at position %d. Jumps plus 1 gives the position." % (T, pos)),
    ]
    note = "Yes! %d − %d = %d is %d jumps of %d, and %d + 1 = %d." % (T, a0, climb, jumps, d, jumps, pos)
    return tpl, item(q=q, ans=fmt(pos), ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("which", a0, d, pos))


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
        "A similar one: in 700, 675, ?, 625, the jump is 25 less each time, so the missing number is 650.",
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


# ── 5. 1 + 2 + ... + n, and 2 + 4 + ... + 2n, in a story (Easy) ──────────────

def e_sum(rng, k):
    tpl = "ab"[k % 2]
    name, he, _his, _ = person(rng)
    if tpl == "a":
        m = rng.randrange(20, 41)
        P = m * (m + 1)
        ans = P // 2
        need(sum(range(1, m + 1)) == ans, "sum of 1 to n two ways")
        q = ("%s saves ₹1 on the 1st day of a month, ₹2 on the 2nd day, ₹3 on the 3rd day, and so on, saving one rupee "
             "more each day. How much has %s saved in all after %d days?" % (name, he, m))
        fmt = lambda v: "₹" + ic(v)
        wrong = [
            (fmt(m * m), "This multiplies %d by itself. Pair the first and last days instead: each pair makes %d + 1." % (m, m),
             "%d × %d" % (m, m)),
            (fmt(P), "This forgets to halve. Writing the days forwards and backwards counts every rupee twice.",
             "%d × (%d + 1)" % (m, m)),
            (fmt(m * (m - 1) // 2), "This adds only up to day %d − 1. Day %d counts too." % (m, m),
             "%d × (%d − 1) ÷ 2" % (m, m)),
        ]
        hints = [
            "The savings are 1 + 2 + 3 + … up to %d rupees." % m,
            "Write the sum forwards and backwards: each pair of days makes %d + 1. Then halve." % m,
            "A similar one: 1 + 2 + … + 10 = 10 × 11 ÷ 2 = 55.",
        ]
        steps = [
            "The savings are 1 + 2 + 3 + … up to %d rupees." % m,
            "Written forwards and backwards, each pair makes %d + 1 = %d, and there are %d pairs." % (m, m + 1, m),
            "Total = %d × %d ÷ 2 = %d." % (m, m + 1, ans),
            "So %s has saved %s." % (he, fmt(ans)),
        ]
        beats = [
            B("One rupee on day 1, two on day 2, and so on up to day %d. How much in all?" % m,
              W("q", "1 + 2 + 3 + … + %d" % m, "given", True), W("q2", "Total = ?", label=True)),
            B("Write the days forwards, then backwards underneath: 1 under %d, 2 under %d, and so on." % (m, m - 1),
              W("s1", "1 + %d = %d" % (m, m + 1)), W("s2", "2 + %d = %d" % (m - 1, m + 1))),
            B("What does every pair add up to?",
              ask=ASK(["%d" % (m + 1), "%d" % m, "%d" % (m - 1)], 0, "1 and %d make %d, and every other pair does too." % (m, m + 1), rot=k)),
            B("There are %d pairs of %d: %d times %d is %d. But that is the sum written twice." % (m, m + 1, m, m + 1, P),
              W("s3", "%d × %d = %d" % (m, m + 1, P))),
            B("So halve it: %d divided by 2 is %d." % (P, ans),
              W("s4", "%d ÷ 2 = %d" % (P, ans)), W("ans", "Total = %s" % fmt(ans), "answer", True), MARK("ans", ic(ans))),
            B("Check: the average day is halfway between 1 and %d, and %d days at that make %d." % (m, m, ans),
              W("c1", "(1 + %d) ÷ 2 × %d = %d" % (m, m, ans))),
            B("So %s has saved %d rupees. Pair the first and the last, then halve." % (he, ans)),
        ]
        note = "Yes! Each pair of days makes %d, and %d × %d ÷ 2 = %d." % (m + 1, m, m + 1, ans)
    else:
        m = rng.randrange(10, 26)
        half = m * (m + 1) // 2
        ans = 2 * half
        need(sum(range(2, 2 * m + 1, 2)) == ans and ans == m * (m + 1), "sum of even numbers two ways")
        q = ("A shop stacks cups in %d rows. The top row has 2 cups, the next row has 4, the next has 6, and so on, "
             "with 2 more cups in each row. How many cups are there in all?" % m)
        fmt = ic
        wrong = [
            (ic(2 * m), "This is only the bottom row, which has 2 × %d cups. Every row counts." % m, "2 × %d" % m),
            (ic(half), "This adds 1 + 2 + … up to %d. The rows hold twice as many: 2, 4, 6, and so on." % m,
             "%d × (%d + 1) ÷ 2" % (m, m)),
            (ic(m * 2 * m), "This gives every row as many cups as the bottom row. The rows get longer one by one.",
             "%d × 2 × %d" % (m, m)),
        ]
        hints = [
            "The rows hold 2, 4, 6, … cups: twice 1, 2, 3, and so on.",
            "Add 1 + 2 + … up to %d first, then double it." % m,
            "A similar one: 2 + 4 + … + 20 is twice 1 + 2 + … + 10, so 2 × 55 = 110.",
        ]
        steps = [
            "The rows hold 2 + 4 + 6 + … up to %d cups, which is twice 1 + 2 + … up to %d." % (2 * m, m),
            "The sum of 1 to %d is %d × %d ÷ 2 = %d." % (m, m, m + 1, half),
            "Cups = 2 × %d = %d." % (half, ans),
            "So there are %d cups in all." % ans,
        ]
        beats = [
            B("%d rows of cups: 2, then 4, then 6, and so on. How many cups in all?" % m,
              W("q", "2 + 4 + 6 + … for %d rows" % m, "given", True), W("q2", "Cups = ?", label=True)),
            B("How many cups are in the bottom row, row %d?" % m,
              ask=ASK(["%d" % (2 * m), "%d" % m, "%d" % (m + 2)], 0, "Row 1 has 2 and each row adds 2, so row %d has 2 times %d." % (m, m), rot=k)),
            B("Row %d has 2 times %d cups. Each row is 2 times its row number, so the total is twice 1 plus 2 plus and so on up to %d." % (m, m, m),
              W("s0", "2 × %d = %d" % (m, 2 * m)), W("s1", "Cups = 2 × (1 + 2 + … + %d)" % m, label=True)),
            B("1 up to %d adds to %d times %d divided by 2, which is %d." % (m, m, m + 1, half),
              W("s2", "%d × %d ÷ 2 = %d" % (m, m + 1, half))),
            B("Double it: 2 times %d is %d." % (half, ans),
              W("s3", "2 × %d = %d" % (half, ans)), W("ans", "Cups = %d" % ans, "answer", True), MARK("ans", "%d" % ans)),
            B("Check by pairing: top and bottom rows make 2 plus %d, and there are %d such pairs counted twice." % (2 * m, m),
              W("c1", "(2 + %d) × %d ÷ 2 = %d" % (2 * m, m, ans))),
            B("So there are %d cups. Twice 1 up to %d is the same as 2 up to %d." % (ans, m, 2 * m)),
        ]
        note = "Yes! 1 + 2 + … up to %d makes %d, and 2 × %d = %d." % (m, half, half, ans)
    return tpl, item(q=q, ans=fmt(ans), ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("sum", tpl, m))


# ── 6. The odd numbers up to a given one (Easy) ──────────────────────────────

def e_odd(rng, k):
    tpl = "ab"[k % 2]
    L = rng.randrange(21, 60, 2)
    rows = (L + 1) // 2
    ans = rows * rows
    need(sum(range(1, L + 1, 2)) == ans and len(range(1, L + 1, 2)) == rows, "odd sum two ways")
    if tpl == "a":
        name, he, _his, _ = person(rng)
        q = ("%s makes a pattern with tiles: 1 tile in the first row, 3 in the second row, 5 in the third row, and so on, "
             "2 more in each row, until the last row has %d tiles. How many tiles does %s use in all?" % (name, L, he))
        what, pl = "rows", "tiles"
        close = "So %s uses %d tiles." % (he, ans)
    else:
        q = "What is the sum of all the odd numbers from 1 to %d, that is, 1 + 3 + 5 + … + %d?" % (L, L)
        what, pl = "odd numbers", "in the sum"
        close = "So the sum is %d." % ans
    wrong = [
        (ic(rows), "This counts how many %s there are. The question asks for the total." % what, "(%d + 1) ÷ 2" % L),
        (ic((rows - 1) * (rows - 1)), "This counts one too few. From 1 up to %d in steps of 2 there are (%d + 1) ÷ 2 of them." % (L, L),
         "((%d − 1) ÷ 2) × ((%d − 1) ÷ 2)" % (L, L)),
        (ic(L * (L + 1) // 2), "This adds every number from 1 to %d, even ones included. Only odd numbers are in it." % L,
         "%d × (%d + 1) ÷ 2" % (L, L)),
    ]
    hints = [
        "Adding odd numbers from 1 always makes a square: 1 + 3 = 4 and 1 + 3 + 5 = 9.",
        "First count the odd numbers from 1 to %d." % L,
        "A similar one: 1 + 3 + 5 + 7 + 9 adds 5 odd numbers, so it is 5 × 5 = 25.",
    ]
    steps = [
        "From 1 up to %d in steps of 2 there are (%d + 1) ÷ 2 = %d odd numbers." % (L, L, rows),
        "Adding odd numbers from 1 makes a square: 1 + 3 = 4, 1 + 3 + 5 = 9.",
        "Sum = %d × %d = %d." % (rows, rows, ans),
        close,
    ]
    beats = [
        B("We add the odd numbers 1, 3, 5 and so on, up to %d. What is the total?" % L,
          W("q", "1 + 3 + 5 + … + %d" % L, "given", True), W("q2", "Sum = ?", label=True)),
        B("Look at the first few: 1 plus 3 is 4, and 1 plus 3 plus 5 is 9.",
          W("s1", "1 + 3 = 4"), W("s2", "1 + 3 + 5 = 9")),
        B("What kind of numbers are 4 and 9?",
          ask=ASK(["square numbers", "odd numbers", "multiples of 3"], 0,
                  "4 is 2 times 2 and 9 is 3 times 3: two odd numbers make 2 squared, three make 3 squared.", rot=k)),
        B("So count the odd numbers. From 1 to %d there are %d plus 1, halved, which is %d." % (L, L, rows),
          W("s3", "(%d + 1) ÷ 2 = %d" % (L, rows))),
        B("%d odd numbers add up to %d times %d, which is %d." % (rows, rows, rows, ans),
          W("s4", "%d × %d = %d" % (rows, rows, ans)), W("ans", "Sum = %d" % ans, "answer", True), MARK("ans", "%d" % ans)),
        B("Check by pairing: 1 and %d make %d, and half of %d pairs of %d is %d." % (L, L + 1, rows, L + 1, ans),
          W("c0", "1 + %d = %d" % (L, L + 1)), W("c1", "%d × %d ÷ 2 = %d" % (L + 1, rows, ans))),
        B("%s Count the odd numbers, then square the count." % close),
    ]
    note = "Yes! There are %d odd numbers from 1 to %d, and %d × %d = %d." % (rows, L, rows, rows, ans)
    return tpl, item(q=q, ans=ic(ans), ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("odd", L))


TYPES = [
    ("term-a-little-way-along", "Easy", 2, e_term),
    ("which-term-is-it", "Easy", 2, e_which),
    ("missing-middle-term", "Easy", 2, e_missing),
    ("growing-gaps-next-term", "Easy", 2, e_growing),
    ("sum-one-to-n-story", "Easy", 2, e_sum),
    ("sum-of-odd-numbers", "Easy", 2, e_odd),
]

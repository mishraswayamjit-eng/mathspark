"""Grade 5 Counting & Number Formation: Easy questions (the Easy round, G5D), computed here.

Types: how many multiples of a number up to a few hundred, posts along a road with one at each
end, handshakes (or games) when everyone meets everyone once, the ways to choose one of each of
three things, 2-digit numbers made from number cards (with and without a 0 card), and the digits
printed to number the pages of a book. Each is one step or a simple two-step in a story.

Every answer is computed with a formula and counted a second time by brute force (the actual
list of tickets, posts, pairs, sets, numbers or digits), and need() stops the build if the two
disagree. Each wrong choice is a slip (text, note, calc): `calc` is the slip's arithmetic with
the question's numbers, recomputed from the string by the build (examlib.strict_problems).
"""
import itertools
import re

from examlib import ASK, B, MARK, W, Retry, need, person, retry_unless
from examlib import item as _item

NODE = "gr5_counting"

_NUM = re.compile(r"\d+(?:[.,/]\d+)*")


def _nums(s):
    return {x.replace(",", "") for x in _NUM.findall(s)}


def item(*, q, ans, wrong, **kw):
    """examlib.item, keeping only slips whose note never names a number of the answer."""
    a = _nums(ans)
    seen, kept = {ans}, []
    for w in wrong:
        if w[0] in seen or (_nums(w[1]) & a) or w[0] in ("0", "1"):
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


# ── 1. How many multiples up to a number (Easy) ──────────────────────────────

def e_multiples(rng, k):
    tpl = "ab"[k % 2]
    d = rng.choice([6, 7, 8, 9, 11, 12, 13, 15])
    N = rng.randrange(150, 601)
    q_, r = divmod(N, d)
    retry_unless(r >= 2 and q_ >= 12 and N % 10 != 0)
    last = d * q_
    brute = sum(1 for x in range(1, N + 1) if x % d == 0)
    need(brute == q_ and last <= N < last + d, "multiples two ways")
    if tpl == "a":
        q = ("Raffle tickets at a school fair are numbered from 1 to %d. Every ticket whose number is a multiple of %d "
             "wins a small prize. How many tickets win a prize?" % (N, d))
        what, win = "tickets", "win a prize"
    else:
        name, he, _his, _ = person(rng)
        q = ("A long row of %d bulbs is numbered from 1. %s checks bulb number %d and then every %s bulb after that. "
             "How many bulbs does %s check?" % (N, name, d, nth(d), he))
        what, win = "bulbs", "are checked"
    wrong = [
        (ic(q_ + 1), "This counts one too many. The last multiple of %d up to %d is %d; the next one is more than %d." % (d, N, last, N),
         "%d + 1" % q_),
        (ic(r), "This is the remainder: the %s after the last multiple of %d. It is not the number of multiples." % (what, d),
         "%d − %d × %d" % (N, d, q_)),
        (ic(N - q_), "This counts the %s that are not multiples of %d." % (what, d), "%d − %d" % (N, q_)),
    ]
    hints = [
        "The %s that %s are numbers %d, %d, %d and so on: the multiples of %d." % (what, win, d, 2 * d, 3 * d, d),
        "Find how many times %d goes into %d. Only whole groups of %d count." % (d, N, d),
        "A similar one: from 1 to 100, 100 = 7 × 14 + 2, so 14 numbers are multiples of 7.",
    ]
    steps = [
        "The %s that %s are the multiples of %d: %d, %d, %d, and so on." % (what, win, d, d, 2 * d, 3 * d),
        "%d = %d × %d + %d, so the last multiple of %d up to %d is %d × %d = %d." % (N, d, q_, r, d, N, d, q_, last),
        "That makes %d multiples of %d, from 1 × %d up to %d × %d." % (q_, d, d, q_, d),
        "So %d %s %s." % (q_, what, win),
    ]
    beats = [
        B("The %s are numbered 1 to %d, and the multiples of %d count. How many are there?" % (what, N, d),
          W("q", "1 to %d: count the multiples of %d" % (N, d), "given", True), W("q2", "How many = ?", label=True)),
        B("The multiples of %d come one group of %d at a time. Which sum counts the groups?" % (d, d),
          ask=ASK(["%d ÷ %d" % (N, d), "%d − %d" % (N, d), "%d × %d" % (N, d)], 0,
                  "Each multiple is one more group of %d, so see how many groups of %d fit into %d." % (d, d, N), rot=k)),
        B("%d goes into %d exactly %d times, with %d left over." % (d, N, q_, r), W("s1", "%d × %d + %d = %d" % (d, q_, r, N))),
        B("So the last multiple is %d times %d, which is %d. That is the %s multiple." % (d, q_, last, nth(q_)),
          W("s2", "%d × %d = %d" % (d, q_, last)), W("ans", "How many = %d" % q_, "answer", True), MARK("ans", "%d" % q_)),
        B("Check: the next multiple would be %d plus %d, which is %d, more than %d." % (last, d, last + d, N),
          W("c1", "%d + %d = %d" % (last, d, last + d))),
        B("So %d %s %s. Count the whole groups of %d and leave the remainder out." % (q_, what, win, d)),
    ]
    note = "Yes! %d = %d × %d + %d, so there are %d multiples of %d up to %d." % (N, d, q_, r, q_, d, N)
    return tpl, item(q=q, ans=ic(q_), ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("mult", d, N))


# ── 2. Posts along a road, one at each end (Easy) ────────────────────────────

def e_posts(rng, k):
    tpl = "ab"[k % 2]
    g = rng.choice([5, 8, 10, 12, 15, 20, 25])
    gaps = rng.randrange(12, 41)
    L = g * gaps
    retry_unless(100 <= L <= 800)
    ans = gaps + 1
    brute = len(range(0, L + 1, g))
    need(brute == ans and (ans - 1) * g == L, "posts two ways")
    if tpl == "a":
        q = ("Lamp posts stand along one side of a straight road %d m long, one every %d m, with a post at both ends "
             "of the road. How many lamp posts are there?" % (L, g))
        thing = "lamp posts"
    else:
        name, he, _his, _ = person(rng)
        q = ("%s plants saplings in a straight line along a path %d m long, one every %d m, starting at one end "
             "of the path and finishing at the other. How many saplings does %s plant?" % (name, L, g, he))
        thing = "saplings"
    one = thing[:-1]
    wrong = [
        (ic(gaps), "This counts the gaps. With a %s at both ends there is always one more %s than gaps." % (one, one),
         "%d ÷ %d" % (L, g)),
        (ic(gaps - 1), "This leaves out the %s at both ends. The question puts one at each end." % thing,
         "%d ÷ %d − 1" % (L, g)),
        (ic(gaps + 2), "This adds 2 for the two end %s, but one of them is already counted with the gaps." % thing,
         "%d ÷ %d + 2" % (L, g)),
    ]
    hints = [
        "Think about the gaps between the %s first, then the %s themselves." % (thing, thing),
        "Divide %d by %d to count the gaps. With one at both ends, there is one more %s than gaps." % (L, g, one),
        "A similar one: a 30 m fence with a post every 5 m has 30 ÷ 5 = 6 gaps, so it has 7 posts.",
    ]
    steps = [
        "Number of gaps = %d ÷ %d = %d." % (L, g, gaps),
        "With one at both ends, there is one more %s than gaps." % one,
        "%s = %d + 1 = %d." % (thing[:1].upper() + thing[1:], gaps, ans),
        "So there are %d %s." % (ans, thing),
    ]
    beats = [
        B("A line %d metres long has a %s every %d metres, with one at both ends. How many %s?" % (L, one, g, thing),
          W("q", "%d m long, one every %d m, both ends" % (L, g), "given", True), W("q2", "How many = ?", label=True)),
        B("First count the gaps: %d divided by %d is %d." % (L, g, gaps), W("s1", "%d ÷ %d = %d" % (L, g, gaps))),
        B("With a %s at both ends, how do the %s compare with the gaps?" % (one, thing),
          ask=ASK(["one more than the gaps", "the same as the gaps", "one fewer than the gaps"], 0,
                  "The first %s comes before the first gap, and then each gap ends with a %s, so there is one extra." % (one, one), rot=k)),
        B("So there are %d plus 1, which is %d." % (gaps, ans),
          W("s2", "%d + 1 = %d" % (gaps, ans)), W("ans", "How many = %d" % ans, "answer", True), MARK("ans", "%d" % ans)),
        B("Check: the %d %s sit %d gaps apart, and %d times %d is %d metres, the whole length." % (ans, thing, gaps, gaps, g, L),
          W("c1", "%d × %d = %d" % (gaps, g, L))),
        B("So there are %d %s. With one at both ends, add 1 to the gaps." % (ans, thing)),
    ]
    note = "Yes! %d ÷ %d = %d gaps, and %d + 1 = %d." % (L, g, gaps, gaps, ans)
    return tpl, item(q=q, ans=ic(ans), ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("posts", g, L))


# ── 3. Everyone meets everyone once (Easy) ───────────────────────────────────

def e_handshakes(rng, k):
    tpl = "ab"[k % 2]
    m = rng.randrange(8, 16)
    pairs = m * (m - 1)
    ans = pairs // 2
    brute = len(list(itertools.combinations(range(m), 2)))
    need(brute == ans and pairs % 2 == 0, "handshakes two ways")
    if tpl == "a":
        q = ("At a club meeting, each of the %d members shakes hands once with every other member. "
             "How many handshakes are there in all?" % m)
        one, act, who = "handshake", "shakes hands with", "members"
    else:
        q = ("In a chess tournament, each of the %d players plays exactly one game against every other player. "
             "How many games are played in all?" % m)
        one, act, who = "game", "plays", "players"
    wrong = [
        (ic(pairs), "This counts every %s twice, once for each of the two %s in it. Halve it." % (one, who),
         "%d × (%d − 1)" % (m, m)),
        (ic(m * (m + 1) // 2), "This adds 1 + 2 + … up to %d. The first of the %s meets only the other %d − 1, so stop one sooner."
         % (m, who, m), "%d × (%d + 1) ÷ 2" % (m, m)),
        (ic(m - 1), "This is how many %ss one of the %s has. Every one of them takes part, so there are more." % (one, who),
         "%d − 1" % m),
    ]
    hints = [
        "Each of the %s %s all the others, but one %s always needs two of them." % (who, act, one),
        "Multiply %d by %d − 1, then halve, because each %s is counted by both %s in it." % (m, m, one, who),
        "A similar one: 6 people make 6 × 5 ÷ 2 = 15 handshakes.",
    ]
    steps = [
        "Each of the %d %s %s the other %d: %d × %d = %d." % (m, who, act, m - 1, m, m - 1, pairs),
        "That counts every %s twice, once for each of the two %s in it." % (one, who),
        "%ss = %d ÷ 2 = %d." % (one.capitalize(), pairs, ans),
        "So there are %d %ss." % (ans, one),
    ]
    beats = [
        B("%d %s, and each pair meets exactly once. How many %ss is that?" % (m, who, one),
          W("q", "%d %s, each pair once" % (m, who), "given", True), W("q2", "%ss = ?" % one.capitalize(), label=True)),
        B("Each of the %d %s meets the other %d. That gives %d times %d, which is %d." % (m, who, m - 1, m, m - 1, pairs),
          W("s1", "%d × %d = %d" % (m, m - 1, pairs))),
        B("But look at one %s between two %s. How many times has it been counted?" % (one, who),
          ask=ASK(["twice", "once", "three times"], 0,
                  "Each of the two %s counted it, so every %s is in the %d twice." % (who, one, pairs), rot=k)),
        B("So halve it: %d divided by 2 is %d." % (pairs, ans),
          W("s2", "%d ÷ 2 = %d" % (pairs, ans)), W("ans", "%ss = %d" % (one.capitalize(), ans), "answer", True), MARK("ans", "%d" % ans)),
        B("Check by counting on: the first meets %d, the next meets %d new ones, and so on down to 1. That adds up to %d too." % (m - 1, m - 2, ans),
          W("c1", "%d + %d + … + 2 + 1 = %d" % (m - 1, m - 2, ans), label=True)),
        B("So there are %d %ss. Multiply, then halve, so no pair is counted twice." % (ans, one)),
    ]
    note = "Yes! %d × %d = %d counts each %s twice, and %d ÷ 2 = %d." % (m, m - 1, pairs, one, pairs, ans)
    return tpl, item(q=q, ans=ic(ans), ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("hands", m))


# ── 4. One of each of three things (Easy) ────────────────────────────────────

SETS = {
    "a": ("A school uniform shop has {a} kinds of shirt, {b} kinds of trousers and {c} kinds of belt. A uniform is one shirt, "
          "one pair of trousers and one belt. How many different uniforms can be made?",
          ("shirts", "kinds of trousers", "belts"), "uniforms"),
    "b": ("A canteen thali has one roti, one dal and one sabzi. There are {a} kinds of roti, {b} kinds of dal and {c} kinds "
          "of sabzi. How many different thalis can be made?", ("rotis", "dals", "sabzis"), "thalis"),
}


def e_choices(rng, k):
    tpl = "ab"[k % 2]
    a, b, c = rng.randrange(2, 7), rng.randrange(2, 7), rng.randrange(3, 7)
    ans = a * b * c
    retry_unless(len({a, b, c}) >= 2 and 24 <= ans <= 150)
    brute = len(list(itertools.product(range(a), range(b), range(c))))
    need(brute == ans, "choices two ways")
    text, (x, y, z), out = SETS[tpl]
    q = text.format(a=a, b=b, c=c)
    ab = a * b
    wrong = [
        (ic(a + b + c), "This adds the numbers of choices. Each choice of one thing goes with every choice of the others, so multiply.",
         "%d + %d + %d" % (a, b, c)),
        (ic(ab), "This leaves out the %s. Each of these pairs can go with any of the %d %s." % (z, c, z), "%d × %d" % (a, b)),
        (ic(ab + c), "This adds the %s at the end. Each pair goes with every one of them, so multiply by %d." % (z, c),
         "%d × %d + %d" % (a, b, c)),
    ]
    hints = [
        "For every choice of the first thing there is a choice of the second, and then of the third.",
        "Pair up the first two things first: %d × %d. Then multiply by the %d choices of the last one." % (a, b, c),
        "A similar one: 2 caps, 3 shirts and 4 pairs of socks make 2 × 3 × 4 = 24 outfits.",
    ]
    steps = [
        "The first two things pair up in %d × %d = %d ways." % (a, b, ab),
        "Each pair goes with any of the %d %s: %d × %d = %d." % (c, z, ab, c, ans),
        "So %d different %s can be made." % (ans, out),
    ]
    beats = [
        B("We choose one from %d, one from %d and one from %d. How many different %s?" % (a, b, c, out),
          W("q", "Choices: %d, %d and %d" % (a, b, c), "given", True), W("q2", "Different %s = ?" % out, label=True)),
        B("Should the numbers of choices be added or multiplied?",
          ask=ASK(["multiplied", "added"], 0, "Every choice of one thing goes with every choice of the others, so multiply.", rot=k)),
        B("The first two things: %d times %d is %d pairs." % (a, b, ab), W("s1", "%d × %d = %d" % (a, b, ab))),
        B("Each pair goes with any of the %d %s: %d times %d is %d." % (c, z, ab, c, ans),
          W("s2", "%d × %d = %d" % (ab, c, ans)), W("ans", "Different %s = %d" % (out, ans), "answer", True), MARK("ans", "%d" % ans)),
        B("Check in another order: %d times %d is %d, and %d times that is %d again." % (b, c, b * c, a, ans),
          W("c1", "%d × %d = %d" % (b, c, b * c)), W("c2", "%d × %d = %d" % (a, b * c, ans))),
        B("So %d different %s can be made. One of each: multiply the choices." % (ans, out)),
    ]
    note = "Yes! %d × %d = %d pairs, and %d × %d = %d." % (a, b, ab, ab, c, ans)
    return tpl, item(q=q, ans=ic(ans), ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("choices", a, b, c))


# ── 5. 2-digit numbers from number cards (Easy) ──────────────────────────────

def e_cards(rng, k):
    tpl = "ab"[k % 2]
    name, he, his, _ = person(rng)
    if tpl == "a":
        kk = rng.choice([4, 5])
        ds = sorted(rng.sample(range(1, 10), kk))
        ans = kk * (kk - 1)
    else:
        kk = rng.choice([4, 5])
        ds = [0] + sorted(rng.sample(range(1, 10), kk - 1))
        ans = (kk - 1) * (kk - 1)
    brute = len({10 * x + y for x in ds for y in ds if x != y and x != 0})
    need(brute == ans, "card numbers two ways")
    shown = ", ".join(str(d) for d in ds)
    q = ("%s has %d number cards: %s. %s puts two of the cards side by side to make a 2-digit number. "
         "How many different 2-digit numbers can %s make?" % (name, kk, shown, he.capitalize(), he))
    if tpl == "a":
        wrong = [
            (ic(kk * kk), "This lets one card be used twice, like a number with the same digit in both places. There is only one card of each digit.",
             "%d × %d" % (kk, kk)),
            (ic(kk * (kk - 1) // 2), "This counts a pair of cards only once. Two cards make two numbers, one each way round.",
             "%d × (%d − 1) ÷ 2" % (kk, kk)),
            (ic(kk + kk - 1), "This adds the choices for the two places. For each tens card there are %d − 1 ones cards, so multiply." % kk,
             "%d + (%d − 1)" % (kk, kk)),
        ]
        hints = [
            "Choose the card for the tens place first, then the card for the ones place from the cards that are left.",
            "There are %d choices for the tens place. How many cards are left for the ones place?" % kk,
            "A similar one: with cards 1, 2 and 3 there are 3 choices for the tens and 2 for the ones, so 3 × 2 = 6 numbers.",
        ]
        steps = [
            "Tens place: any of the %d cards, so %d choices." % (kk, kk),
            "Ones place: any of the other %d cards." % (kk - 1),
            "Numbers = %d × %d = %d." % (kk, kk - 1, ans),
            "So %s can make %d different numbers." % (he, ans),
        ]
        t_choices, o_choices = kk, kk - 1
        ask = ASK(["%d" % (kk - 1), "%d" % kk, "%d" % (kk - 2)], 0,
                  "One card is already in the tens place, so %d cards are left for the ones place." % (kk - 1), rot=k)
        why = "Any card can go first. After that, one card is used."
    else:
        wrong = [
            (ic(kk * (kk - 1)), "This lets the 0 card go in the tens place. A 2-digit number cannot start with 0.",
             "%d × (%d − 1)" % (kk, kk)),
            (ic((kk - 1) * (kk - 2)), "This also keeps 0 out of the ones place. 0 can be the ones digit of a 2-digit number.",
             "(%d − 1) × (%d − 2)" % (kk, kk)),
            (ic(kk * kk), "This lets one card be used twice and lets 0 go first. There is one card of each digit, and 0 cannot start a number.",
             "%d × %d" % (kk, kk)),
        ]
        hints = [
            "A 2-digit number cannot start with 0, so be careful with the tens place.",
            "The tens place can take any card except 0. After that, how many cards are left, 0 included?",
            "A similar one: with cards 0, 4 and 7 the tens can be 4 or 7 and the ones either of the other two, so 2 × 2 = 4 numbers.",
        ]
        steps = [
            "Tens place: any card except 0, so %d choices." % (kk - 1),
            "Ones place: any of the other %d cards, and 0 is allowed here." % (kk - 1),
            "Numbers = %d × %d = %d." % (kk - 1, kk - 1, ans),
            "So %s can make %d different numbers." % (he, ans),
        ]
        t_choices, o_choices = kk - 1, kk - 1
        ask = ASK(["%d, every card but 0" % (kk - 1), "%d, every card" % kk], 0,
                  "A 2-digit number cannot start with 0, so the 0 card cannot go in the tens place.", rot=k)
        why = "The tens place cannot take the 0 card."
    beats = [
        B("We have the cards %s and make 2-digit numbers from two of them. How many different numbers?" % shown,
          W("q", "Cards %s; two side by side" % shown, "given", True), W("q2", "Different numbers = ?", label=True)),
        B("Fill the tens place first. %s" % why + (" How many cards can go there?" if tpl == "b" else ""),
          **({"ask": ask} if tpl == "b" else {})),
        B("So there are %d choices for the tens place." % t_choices, W("s1", "Tens: %d choices" % t_choices, label=True)),
        B("Now the ones place. How many cards are left for it?" if tpl == "a" else
          "Now the ones place: the %d cards not used, and 0 may go here." % o_choices,
          **({"ask": ask} if tpl == "a" else {})),
        B("Each tens card goes with each ones card: %d times %d is %d." % (t_choices, o_choices, ans),
          W("s2", "%d × %d = %d" % (t_choices, o_choices, ans)), W("ans", "Different numbers = %d" % ans, "answer", True),
          MARK("ans", "%d" % ans)),
        B("Check: each of the %d tens cards starts %d numbers, and %d lots of %d is %d." % (t_choices, o_choices, t_choices, o_choices, ans),
          W("c1", "%d + " % o_choices * (t_choices - 1) + "%d = %d" % (o_choices, ans))),
        B("So %s can make %d different numbers. Fill the tens place first, then the ones." % (he, ans)),
    ]
    note = "Yes! %d choices for the tens and %d for the ones: %d × %d = %d." % (t_choices, o_choices, t_choices, o_choices, ans)
    return tpl, item(q=q, ans=ic(ans), ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("cards", tuple(ds)))


# ── 6. Digits used to number the pages of a book (Easy) ──────────────────────

def e_pages(rng, k):
    tpl = "ab"[k % 2]
    N = rng.randrange(35, 100)
    retry_unless(N % 10 != 0)
    two = N - 9
    d2 = 2 * two
    ans = 9 + d2
    brute = sum(len(str(i)) for i in range(1, N + 1))
    need(brute == ans, "page digits two ways")
    if tpl == "a":
        q = "The pages of a story book are numbered from 1 to %d. How many digits are printed to number all the pages?" % N
        items = "pages"
    else:
        name, he, _his, _ = person(rng)
        q = "%s writes every number from 1 to %d in a long line on the board. How many digits does %s write in all?" % (name, N, he)
        items = "numbers"
    wrong = [
        (ic(2 * N), "This counts two digits for every one of the %s, but 1 to 9 have only one digit each." % items, "2 × %d" % N),
        (ic(d2), "This counts only the 2-digit %s, 10 to %d. The %s 1 to 9 add 9 more digits." % (items, N, items),
         "2 × (%d − 9)" % N),
        (ic(9 + 2 * (N - 10)), "This counts the %s from 10 to %d as %d − 10. Both 10 and %d count, so there are %d of them."
         % (items, N, N, N, two), "9 + 2 × (%d − 10)" % N),
    ]
    hints = [
        "The %s 1 to 9 use one digit each; from 10 on, each uses two digits." % items,
        "Count the 2-digit %s from 10 to %d: that is %d − 9 of them." % (items, N, N),
        "A similar one: 1 to 20 uses 9 + 11 × 2 = 31 digits.",
    ]
    steps = [
        "1 to 9 use 9 digits, one each.",
        "10 to %d are %d − 9 = %d %s of two digits: %d × 2 = %d digits." % (N, N, two, items, two, d2),
        "Digits = 9 + %d = %d." % (d2, ans),
        "So %d digits are used in all." % ans,
    ]
    beats = [
        B("We write every number from 1 to %d. How many digits is that?" % N,
          W("q", "Numbers 1 to %d: count the digits" % N, "given", True), W("q2", "Digits = ?", label=True)),
        B("Do all the numbers from 1 to %d use the same number of digits?" % N,
          ask=ASK(["no: 1 to 9 use one digit", "yes: they all use two digits"], 0,
                  "1 to 9 are written with a single digit; only 10 and after use two.", rot=k)),
        B("1 to 9 are nine numbers of one digit each: 9 digits.", W("s1", "1 to 9: 9 digits", label=True)),
        B("From 10 to %d there are %d minus 9, which is %d numbers, each with two digits." % (N, N, two),
          W("s2", "%d − 9 = %d" % (N, two)), W("s3", "%d × 2 = %d" % (two, d2))),
        B("Add the two parts: 9 plus %d is %d." % (d2, ans),
          W("s4", "9 + %d = %d" % (d2, ans)), W("ans", "Digits = %d" % ans, "answer", True), MARK("ans", "%d" % ans)),
        B("Check another way: if every number had two digits there would be %d times 2, which is %d; 1 to 9 each have one fewer, so take away 9." % (N, 2 * N),
          W("c1", "%d × 2 = %d" % (N, 2 * N)), W("c2", "%d − 9 = %d" % (2 * N, ans))),
        B("So %d digits are used. Count the one-digit and the two-digit numbers apart." % ans),
    ]
    note = "Yes! 9 digits for 1 to 9 and %d × 2 = %d for 10 to %d: 9 + %d = %d." % (two, d2, N, d2, ans)
    return tpl, item(q=q, ans=ic(ans), ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("pages", N))


TYPES = [
    ("multiples-up-to-a-number", "Easy", 2, e_multiples),
    ("posts-with-both-ends", "Easy", 2, e_posts),
    ("everyone-meets-once", "Easy", 2, e_handshakes),
    ("one-of-each-of-three", "Easy", 2, e_choices),
    ("two-digit-numbers-from-cards", "Easy", 2, e_cards),
    ("digits-to-number-pages", "Easy", 2, e_pages),
]

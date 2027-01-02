"""Grade 5 Decimal Fractions: exam-level Medium and Hard questions (round two, G5C), computed here.

The bank had only 16 Medium and 6 Hard decimal questions a mock may use. These follow the kinds
of question the Grade 5 paper asks (decimal arithmetic in a shopping story, shifting the point,
a calculator slip undone, unit rates, dozens, a fraction as a decimal and a per cent, minutes and
grams as decimals, estimating, spotting a slip in someone's working, ordering mixed forms),
never their wording or numbers.

Each type function draws clean numbers, computes the answer exactly (Fraction), builds each
wrong choice as a slip (text, note, calc): `calc` is the slip's arithmetic written with the
question's numbers, and the build recomputes it from the string (examlib.strict_problems). The
answer is re-derived a second way and asserted.

Living Maths: the place board animates one column sum or one slide of the point, taken from the
lesson's answer line ("500 − 245.75 = 254.25", "4.56 ÷ 10 = 0.456"). So every lesson here works
first and writes its answer as that single operation, with at most three decimal places.
"""
from fractions import Fraction as F

from examlib import ASK, B, MARK, NOTE, W, cap, item, n, need, person, retry_unless

NODE = "gr5_decimals"


def mo(x):
    """A rupee amount as the bank writes money: 254.25, 91.50, 765."""
    x = F(x)
    retry_unless((x * 100).denominator == 1 and x > 0)
    if x.denominator == 1:
        return str(x.numerator)
    c = int(x * 100)
    return "%d.%02d" % (c // 100, c % 100)


def rp(x):
    return "₹" + mo(x)


def paise(rng, lo, hi, step=5):
    """A price from ₹lo to ₹hi in steps of `step` paise, never a whole number of rupees."""
    v = F(rng.randrange(lo * 100, hi * 100, step), 100)
    retry_unless(v.denominator != 1)
    return v


def places(x):
    x = F(x)
    for k in range(0, 7):
        if (x * 10 ** k).denominator == 1:
            return k
    return 99


# ── 1. Change from a note (Medium) ───────────────────────────────────────────

SHOPS = [
    # (plural, one, short, lo, hi, second, lo, hi, third, lo, hi)
    ("packets of biscuits", "packet of biscuits", "biscuits", 18, 60, "bottle of oil", 90, 240, "packet of salt", 8, 40),
    ("notebooks", "notebook", "notebooks", 25, 60, "geometry box", 90, 200, "pen", 8, 40),
    ("kites", "kite", "kites", 15, 45, "roll of string", 60, 150, "packet of sweets", 20, 60),
    ("bars of soap", "bar of soap", "soap", 20, 55, "tube of toothpaste", 60, 140, "comb", 10, 35),
]


def m_change(rng, k):
    tpl = "ab"[k % 2]
    plural, one, short, lo1, hi1, second, lo2, hi2, third, lo3, hi3 = SHOPS[rng.randrange(len(SHOPS))]
    q1 = rng.choice([2, 3])
    a, b, c = paise(rng, lo1, hi1), paise(rng, lo2, hi2), paise(rng, lo3, hi3)
    X = q1 * a
    T = X + b + c
    N = 200 if T <= 190 else 500
    retry_unless(N - T >= 10)
    C = N - T
    need(N * 100 - (q1 * int(a * 100) + int(b * 100) + int(c * 100)) == C * 100, "change two ways")
    name, he, his, him = person(rng)
    s2, s3 = second.split(" of ")[-1], third.split(" of ")[-1]
    if tpl == "a":
        q = "%s buys %d %s at ₹%s each, a %s for ₹%s and a %s for ₹%s. %s pays with a ₹%d note. How much change does %s get?" % (
            name, q1, plural, mo(a), second, mo(b), third, mo(c), cap(he), N, he)
    else:
        q = "At a shop, %d %s cost ₹%s each, a %s costs ₹%s and a %s costs ₹%s. %s buys %d %s, one %s and one %s, and pays with a ₹%d note. What change should %s get back?" % (
            q1, plural, mo(a), second, mo(b), third, mo(c), name, q1, plural, s2, s3, N, he)
    ans = rp(C)
    wrong = [
        (rp(N - (a + b + c)), "This counts only one %s. %s buys %d of them." % (one, cap(he), q1),
         "%d − (%s + %s + %s)" % (N, mo(a), mo(b), mo(c))),
        (rp(T), "This is the whole bill. The change is what is left of the ₹%d note after paying it." % N,
         "%d × %s + %s + %s" % (q1, mo(a), mo(b), mo(c))),
        (rp(N - (X + b)), "This leaves out the %s." % s3, "%d − (%d × %s + %s)" % (N, q1, mo(a), mo(b))),
    ]
    if N - q1 * (a + b + c) > 0:
        wrong.append((rp(N - q1 * (a + b + c)), "This buys %d of every item. Only the %s come %d at a time." % (q1, short, q1),
                      "%d − %d × (%s + %s + %s)" % (N, q1, mo(a), mo(b), mo(c))))
    hints = [
        "Find the whole bill first, then take it away from the note.",
        "The %s cost %d × ₹%s. Add the other two prices to that." % (short, q1, mo(a)),
        "A similar one: 2 pens at ₹12.50 each and a ruler for ₹8.25 cost ₹25 + ₹8.25 = ₹33.25, so a ₹50 note gives ₹16.75 back.",
    ]
    steps = [
        "%s: %d × %s = ₹%s." % (cap(short), q1, mo(a), mo(X)),
        "Bill: %s + %s + %s = ₹%s." % (mo(X), mo(b), mo(c), mo(T)),
        "Change: %d − %s = ₹%s." % (N, mo(T), mo(C)),
        "So %s gets ₹%s change." % (name, mo(C)),
    ]
    beats = [
        B("%s buys %d %s at %s rupees each, a %s for %s rupees and a %s for %s rupees, and pays with a %d rupee note." % (
            name, q1, plural, mo(a), second, mo(b), third, mo(c), N),
          W("q", "%s: %d at ₹%s each" % (cap(short), q1, mo(a)), "given", True),
          W("q1", "%s ₹%s, %s ₹%s" % (s2, mo(b), s3, mo(c)), label=True),
          W("q2", "Paid ₹%d. Change = ?" % N, label=True)),
        B("First the %s. %d at %s rupees each: %d times %s is %s." % (short, q1, mo(a), q1, mo(a), mo(X)),
          W("s1", "%d × %s = %s" % (q1, mo(a), mo(X))), NOTE("s1", "= %s" % mo(X), short)),
        B("Now the whole bill. Which sum gives it?",
          ask=ASK(["%s + %s + %s" % (mo(X), mo(b), mo(c)), "%s + %s" % (mo(X), mo(b)), "%s + %s + %s" % (mo(a), mo(b), mo(c))], 0,
                  "The bill has every item in it, and the %s count %d times." % (short, q1), rot=k)),
        B("Line up the points and add: %s plus %s plus %s is %s rupees." % (mo(X), mo(b), mo(c), mo(T)),
          W("s2", "%s + %s + %s = %s" % (mo(X), mo(b), mo(c), mo(T))), NOTE("s2", "= %s" % mo(T), "the bill")),
        B("The change is the note take away the bill: %d minus %s is %s." % (N, mo(T), mo(C)),
          W("ans", "%d − %s = %s" % (N, mo(T), mo(C)), "answer"), MARK("ans", mo(C))),
        B("Check: the bill and the change together make the note. %s plus %s is %d." % (mo(T), mo(C), N),
          W("c1", "%s + %s = %d" % (mo(T), mo(C), N))),
        B("So %s gets %s rupees back. Add the whole bill first, then take it from the note." % (name, mo(C))),
    ]
    note = "Yes! The bill is %s + %s + %s = ₹%s, and %d − %s = ₹%s." % (mo(X), mo(b), mo(c), mo(T), N, mo(T), mo(C))
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("chg", q1, a, b, c))


# ── 2. Unit rate (Medium) ────────────────────────────────────────────────────

RATES = [
    # (thing, unit as printed, unit plural spoken, unit one spoken, lo, hi)
    ("rice", "kg", "kilograms", "kilogram", 38, 95),
    ("milk", "litres", "litres", "litre", 48, 72),
    ("cloth", "m", "metres", "metre", 45, 160),
    ("toor dal", "kg", "kilograms", "kilogram", 90, 180),
    ("mustard oil", "litres", "litres", "litre", 120, 210),
]


def m_unit_rate(rng, k):
    tpl = "ab"[k % 2]
    thing, u_print, u_pl, u_one, lo, hi = RATES[rng.randrange(len(RATES))]
    q1 = rng.choice([4, 5, 6, 8])
    u = paise(rng, lo, hi, 25)
    P = q1 * u
    q2 = rng.choice(range(q1 + 2, 13))
    C = q2 * u
    need(C == P * q2 / q1, "unit rate two ways")
    retry_unless(((u * q2 / 10) * 100).denominator == 1)
    up = lambda x: "%d %s" % (x, u_print)
    if tpl == "a":
        q = "%s of %s cost ₹%s. What is the cost of %s of %s?" % (up(q1), thing, mo(P), up(q2), thing)
    else:
        name, he, his, him = person(rng)
        q = "%s pays ₹%s for %s of %s. At the same rate, how much will %s pay for %s?" % (name, mo(P), up(q1), thing, he, up(q2))
    ans = rp(C)
    wrong = [
        (rp(u * (q2 - q1)), "This pays only for the extra %s, not for all of them." % u_pl, "%s × (%d − %d)" % (mo(u), q2, q1)),
        (rp(P * q2), "This multiplies the price of all %d %s by %d. Find the price of 1 %s first." % (q1, u_pl, q2, u_one),
         "%s × %d" % (mo(P), q2)),
        (rp(u * q2 / 10), "This puts the point one place too far left in the price of 1 %s." % u_one,
         "%s ÷ %d ÷ 10 × %d" % (mo(P), q1, q2)),
        (rp(P + u * q2), "This adds the price of the first %d %s on top." % (q1, u_pl), "%s + %s × %d" % (mo(P), mo(u), q2)),
    ]
    hints = [
        "Find the cost of 1 %s first." % u_one,
        "Share ₹%s equally over %d to get the cost of 1 %s, then multiply by %d." % (mo(P), q1, u_one, q2),
        "A similar one: 4 kg cost ₹130, so 1 kg costs 130 ÷ 4 = ₹32.50, and 6 kg cost 6 × 32.50 = ₹195.",
    ]
    steps = [
        "1 %s costs %s ÷ %d = ₹%s." % (u_one, mo(P), q1, mo(u)),
        "%s cost %d × %s = ₹%s." % (up(q2), q2, mo(u), mo(C)),
        "So %s of %s cost ₹%s." % (up(q2), thing, mo(C)),
    ]
    beats = [
        B("%d %s of %s cost %s rupees. We want the cost of %d %s." % (q1, u_pl, thing, mo(P), q2, u_pl),
          W("q", "%s of %s cost ₹%s" % (up(q1), thing, mo(P)), "given", True),
          W("q2", "%s cost ?" % up(q2), label=True)),
        B("What should we find first?",
          ask=ASK(["the cost of 1 %s" % u_one, "%s × %d" % (mo(P), q2), "%s + %d" % (mo(P), q2)], 0,
                  "The price is for %d %s together, so share it out to find the price of one." % (q1, u_pl), rot=k)),
        B("%s divided by %d is %s rupees for 1 %s." % (mo(P), q1, mo(u), u_one),
          W("s1", "%s ÷ %d = %s" % (mo(P), q1, mo(u))), NOTE("s1", "= %s" % mo(u), "1 %s" % u_one)),
        B("Now %d %s: %d times %s is %s." % (q2, u_pl, q2, mo(u), mo(C)),
          W("ans", "%d × %s = %s" % (q2, mo(u), mo(C)), "answer"), MARK("ans", mo(C))),
        B("Check: %s shared over %d is %s again, the same price for 1 %s." % (mo(C), q2, mo(u), u_one),
          W("c1", "%s ÷ %d = %s" % (mo(C), q2, mo(u)))),
        B("So %d %s cost %s rupees. Find the price of one, then multiply." % (q2, u_pl, mo(C))),
    ]
    note = "Yes! 1 %s costs %s ÷ %d = ₹%s, and %d × %s = ₹%s." % (u_one, mo(P), q1, mo(u), q2, mo(u), mo(C))
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("rate", thing, q1, u, q2))


# ── 3. Dozens (Medium) ───────────────────────────────────────────────────────

SINGLES = ["pencils", "erasers", "bangles", "marbles", "hair clips", "candles"]


def m_dozen(rng, k):
    tpl = "ab"[k % 2]
    name, he, his, him = person(rng)
    if tpl == "a":
        things = rng.choice(SINGLES)
        p = paise(rng, 2, 12, 25)
        d = rng.choice([2, 3, 4, 5])
        e = rng.choice(range(3, 10))
        cnt = 12 * d + e
        C = cnt * p
        need(C == d * 12 * p + e * p, "dozens two ways")
        q = "%s cost ₹%s each. %s buys %d dozen and %d %s. How much does %s pay?" % (cap(things), mo(p), name, d, e, things, he)
        ans = rp(C)
        wrong = [
            (rp((d * 10 + e) * p), "This counts a dozen as 10. A dozen is 12.", "(%d × 10 + %d) × %s" % (d, e, mo(p))),
            (rp(d * 12 * p), "This leaves out the %d extra %s." % (e, things), "%d × 12 × %s" % (d, mo(p))),
            (rp((d + e) * p), "This treats %d dozen as just %d %s." % (d, d, things), "(%d + %d) × %s" % (d, e, mo(p))),
        ]
        hints = [
            "Count how many %s that is first: a dozen is 12." % things,
            "%d dozen is %d × 12. Add the %d extra, then multiply by ₹%s." % (d, d, e, mo(p)),
            "A similar one: 2 dozen and 3 buttons at ₹1.50 each is 27 buttons, and 27 × 1.50 = ₹40.50.",
        ]
        steps = [
            "%d dozen and %d more is %d × 12 + %d = %d %s." % (d, e, d, e, cnt, things),
            "Cost = %d × %s = ₹%s." % (cnt, mo(p), mo(C)),
            "So %s pays ₹%s." % (name, mo(C)),
        ]
        beats = [
            B("%s cost %s rupees each. %s buys %d dozen and %d more." % (cap(things), mo(p), name, d, e),
              W("q", "%s at ₹%s each" % (cap(things), mo(p)), "given", True),
              W("q2", "%d dozen and %d: cost = ?" % (d, e), label=True)),
            B("How many are there in one dozen?",
              ask=ASK(["12", "10", "6"], 0, "A dozen is always 12.", rot=k)),
            B("So %d dozen is %d times 12, which is %d." % (d, d, 12 * d), W("s1", "%d × 12 = %d" % (d, 12 * d))),
            B("With the %d extra, that is %d plus %d, which is %d %s." % (e, 12 * d, e, cnt, things),
              W("s2", "%d + %d = %d" % (12 * d, e, cnt)), NOTE("s2", "= %d" % cnt, things)),
            B("Each costs %s rupees: %d times %s is %s." % (mo(p), cnt, mo(p), mo(C)),
              W("ans", "%d × %s = %s" % (cnt, mo(p), mo(C)), "answer"), MARK("ans", mo(C))),
            B("Check by parts: the dozens cost %d times %s, and the extra %d cost %d times %s. Together %s." % (
                12 * d, mo(p), e, e, mo(p), mo(C)),
              W("c1", "%d × %s + %d × %s = %s" % (12 * d, mo(p), e, mo(p), mo(C)))),
            B("So %s pays %s rupees. Turn dozens into twelves first." % (name, mo(C))),
        ]
        note = "Yes! That is %d %s, and %d × %s = ₹%s." % (cnt, things, cnt, mo(p), mo(C))
        key = ("dozA", things, p, d, e)
    else:
        u = paise(rng, 4, 12, 25)
        p = 12 * u
        kk = rng.choice([1, 2, 3, 4])
        cnt = 12 * kk + 6
        C = cnt * u
        need(C == kk * p + p / 2, "half dozens two ways")
        what = rng.choice([("Eggs", "eggs", "egg"), ("Bananas", "bananas", "banana"), ("Oranges", "oranges", "orange")])
        q = "%s are sold at ₹%s a dozen. What do %d %s cost?" % (what[0], mo(p), cnt, what[1])
        ans = rp(C)
        wrong = [
            (rp(p / 10 * cnt), "This shares the dozen price among 10. A dozen is 12.", "%s ÷ 10 × %d" % (mo(p), cnt)),
            (rp(kk * p), "This pays for %d dozen and leaves out the half dozen." % kk, "%d × %s" % (kk, mo(p))),
            (rp((kk + 1) * p), "This pays a whole dozen's price for the last 6. They are only half a dozen.", "(%d + 1) × %s" % (kk, mo(p))),
        ]
        hints = [
            "Find the price of 1 %s from the price of a dozen." % what[2],
            "A dozen is 12, so 1 %s costs ₹%s ÷ 12. Then multiply by %d." % (what[2], mo(p), cnt),
            "A similar one: at ₹42 a dozen, 1 costs 42 ÷ 12 = ₹3.50, so 18 cost 18 × 3.50 = ₹63.",
        ]
        steps = [
            "%d %s is %d dozen and a half." % (cnt, what[1], kk),
            "1 %s costs %s ÷ 12 = ₹%s." % (what[2], mo(p), mo(u)),
            "%d %s cost %d × %s = ₹%s." % (cnt, what[1], cnt, mo(u), mo(C)),
            "So %d %s cost ₹%s." % (cnt, what[1], mo(C)),
        ]
        beats = [
            B("%s cost %s rupees a dozen. What do %d of them cost?" % (what[0], mo(p), cnt),
              W("q", "%s: ₹%s a dozen" % (what[0], mo(p)), "given", True),
              W("q2", "%d %s cost ?" % (cnt, what[1]), label=True)),
            B("How many are there in a dozen?", ask=ASK(["12", "10", "6"], 0, "A dozen is always 12.", rot=k)),
            B("So 1 %s costs %s divided by 12, which is %s rupees." % (what[2], mo(p), mo(u)),
              W("s1", "%s ÷ 12 = %s" % (mo(p), mo(u))), NOTE("s1", "= %s" % mo(u), "1 %s" % what[2])),
            B("%d of them: %d times %s is %s." % (cnt, cnt, mo(u), mo(C)),
              W("ans", "%d × %s = %s" % (cnt, mo(u), mo(C)), "answer"), MARK("ans", mo(C))),
            B("Check: %d is %d dozen and half a dozen. %d times %s, plus half of %s, is %s." % (cnt, kk, kk, mo(p), mo(p), mo(C)),
              W("c1", "%d × %s + %s ÷ 2 = %s" % (kk, mo(p), mo(p), mo(C)))),
            B("So %d %s cost %s rupees. Find the price of one, then multiply." % (cnt, what[1], mo(C))),
        ]
        note = "Yes! 1 %s costs %s ÷ 12 = ₹%s, and %d × %s = ₹%s." % (what[2], mo(p), mo(u), cnt, mo(u), mo(C))
        key = ("dozB", what[1], p, kk)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=key)


# ── 4. A fraction as a decimal, then as a per cent (Medium) ──────────────────

def m_frac_percent(rng, k):
    tpl = "ab"[k % 2]
    b = rng.choice([8, 8, 40, 40, 20, 25])
    a = rng.choice([x for x in range(1, b) if F(x, b).denominator == b])
    D = F(a, b)
    P = D * 100
    need(P == F(100 * a, b) and places(D) <= 3, "per cent two ways")
    retry_unless(P != 50)
    name, he, his, him = person(rng)
    if tpl == "a":
        q = "In a quiz, %s got %d/%d of the questions right. What per cent of the questions did %s get right?" % (name, a, b, he)
        rest = "the part of the quiz %s missed" % he
    else:
        crop = rng.choice(["marigolds", "tomatoes", "spinach", "sunflowers"])
        q = "%d/%d of a school garden is planted with %s. What per cent of the garden is planted with %s?" % (a, b, crop, crop)
        rest = "the part of the garden without %s" % crop
    pc = lambda x: "%s%%" % n(x)
    ans = pc(P)
    wrong = [
        (pc(D), "This stops at the decimal. To make a per cent, multiply the decimal by 100.", "%d ÷ %d" % (a, b)),
        (pc(100 - P), "This is %s." % rest, "(%d − %d) ÷ %d × 100" % (b, a, b)),
        (pc(D * 10), "This multiplies the decimal by 10. Per cent means out of 100, so multiply by 100.", "%d ÷ %d × 10" % (a, b)),
        (pc(D * 1000), "This multiplies the decimal by 1000. Per cent means out of 100, so multiply by 100.", "%d ÷ %d × 1000" % (a, b)),
    ]
    hints = [
        "Change the fraction to a decimal first, then the decimal to a per cent.",
        "Divide %d by %d. Per cent means out of 100, so then multiply by 100." % (a, b),
        "A similar one: 1/8 = 1 ÷ 8 = 0.125, and 0.125 × 100 = 12.5, so 1/8 is 12.5%.",
    ]
    steps = [
        "%d/%d = %d ÷ %d = %s." % (a, b, a, b, n(D)),
        "As a per cent: %s × 100 = %s." % (n(D), n(P)),
        "So it is %s." % ans,
    ]
    beats = [
        B("We want %d over %d as a per cent." % (a, b),
          W("q", "%d/%d as a per cent = ?" % (a, b), "given", True)),
        B("A fraction becomes a decimal when we divide the top by the bottom. %d divided by %d is %s." % (a, b, n(D)),
          W("s1", "%d ÷ %d = %s" % (a, b, n(D))), NOTE("s1", "= %s" % n(D), "as a decimal")),
        B("Per cent means out of how many?", ask=ASK(["100", "10", "1000"], 0, "Per cent means out of 100, so we multiply by 100.", rot=k)),
        B("Multiplying by 100 moves the point two places to the right: %s times 100 is %s." % (n(D), n(P)),
          W("ans", "%s × 100 = %s" % (n(D), n(P)), "answer"), MARK("ans", n(P))),
        B("Check: %s divided by 100 is %s, the decimal we started from." % (n(P), n(D)),
          W("c1", "%s ÷ 100 = %s" % (n(P), n(D)))),
        B("So %d over %d is %s per cent. Divide, then multiply by 100." % (a, b, n(P))),
    ]
    note = "Yes! %d ÷ %d = %s, and %s × 100 = %s." % (a, b, n(D), n(D), n(P))
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("fp", a, b))


# ── 5. Minutes and grams as decimals (Medium: hours; Hard: kilograms) ────────

TIMES = ["A train journey takes", "A film lasts", "A cricket match lasts", "A bus ride takes", "A school picnic lasts"]


def m_unit_time(rng, k):
    tpl = "ab"[k % 2]
    h = rng.choice([1, 2, 3, 4])
    m = rng.choice([x for x in range(3, 60, 3) if x != 30])
    dec = F(m, 60)
    T = h + dec
    need(T * 60 == h * 60 + m and places(dec) <= 2, "hours two ways")
    hw = "1 hour" if h == 1 else "%d hours" % h
    if tpl == "a":
        q = "%s %s %d minutes. How long is that in hours, written as a decimal?" % (rng.choice(TIMES), hw, m)
    else:
        name, he, his, him = person(rng)
        q = "%s studied for %s %d minutes on Sunday. Write this time in hours as a decimal." % (name, hw, m)
    hr = lambda x: "%s hours" % n(x)
    ans = hr(T)
    wrong = [
        (hr(h + F(m, 100)), "This writes %d minutes as %d hundredths of an hour. An hour has 60 minutes, not 100." % (m, m),
         "%d + %d ÷ 100" % (h, m)),
        (hr(h + F(60 - m, 60)), "This is the part of the hour still to come, not the part that has gone.", "%d + (60 − %d) ÷ 60" % (h, m)),
        (hr(F(h * 60 + m, 100)), "This turns it all into minutes and then divides by 100. An hour has 60 minutes.",
         "(%d × 60 + %d) ÷ 100" % (h, m)),
        (hr(h + F(m, 10)), "This puts the point one place too far: %d minutes is less than one hour." % m, "%d + %d ÷ 10" % (h, m)),
    ]
    hints = [
        "An hour has 60 minutes, so %d minutes is %d sixtieths of an hour." % (m, m),
        "Work out %d ÷ 60 as a decimal, then add it to the %s." % (m, "1 whole hour" if h == 1 else "%d whole hours" % h),
        "A similar one: 1 hour 6 minutes. 6 ÷ 60 = 0.1, so it is 1.1 hours.",
    ]
    steps = [
        "An hour has 60 minutes, so %d minutes is %d ÷ 60 of an hour." % (m, m),
        "%d ÷ 60 = %s." % (m, n(dec)),
        "Time = %d + %s = %s hours." % (h, n(dec), n(T)),
        "So it is %s." % ans,
    ]
    beats = [
        B("We want %s %d minutes written in hours, as a decimal." % (hw, m),
          W("q", "%s %d minutes = ? hours" % (hw, m), "given", True)),
        B("The %s %s. The %d minutes are part of an hour. How do we find what part?" % (hw, "is a whole hour" if h == 1 else "are whole hours", m),
          ask=ASK(["%d ÷ 60" % m, "%d ÷ 100" % m, "%d ÷ 10" % m], 0, "An hour has 60 minutes, so divide the minutes by 60.", rot=k)),
        B("%d divided by 60 is %s." % (m, n(dec)), W("l1", "1 hour = 60 minutes", label=True),
          W("s1", "%d ÷ 60 = %s" % (m, n(dec))), NOTE("s1", "= %s" % n(dec), "of an hour")),
        B("Now add the whole hours: %d plus %s is %s." % (h, n(dec), n(T)),
          W("ans", "%d + %s = %s" % (h, n(dec), n(T)), "answer"), MARK("ans", n(T))),
        B("Check: %s times 60 is %d minutes, and %d times 60 plus %d is %d too." % (n(T), h * 60 + m, h, m, h * 60 + m),
          W("c1", "%s × 60 = %d" % (n(T), h * 60 + m)), W("c2", "%d × 60 + %d = %d" % (h, m, h * 60 + m))),
        B("So it is %s hours. Minutes are sixtieths of an hour, not hundredths." % n(T)),
    ]
    note = "Yes! %d ÷ 60 = %s, so %s %d minutes is %s hours." % (m, n(dec), hw, m, n(T))
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("hm", h, m))


def h_unit_kg(rng, k):
    tpl = "ab"[k % 2]
    K1 = rng.choice(range(2, 10))
    g1 = rng.choice([15, 25, 35, 45, 55, 65, 75, 85, 95])
    K2 = rng.choice(range(1, 7))
    g2 = rng.choice([150, 250, 350, 450, 550, 650, 750, 850, 950])
    w1 = K1 + F(g1, 1000)
    w2 = K2 + F(g2, 1000)
    tot = w1 + w2
    need(tot * 1000 == (K1 + K2) * 1000 + g1 + g2 and places(tot) <= 3, "kilograms two ways")
    name, he, his, him = person(rng)
    if tpl == "a":
        q = "%s buys a bag of rice weighing %d kilograms %d grams and a bag of dal weighing %d kilograms %d grams. What is the total weight in kilograms?" % (
            name, K1, g1, K2, g2)
        one, two = "rice", "dal"
    else:
        q = "A parcel weighs %d kilograms %d grams and a second parcel weighs %d kilograms %d grams. What do the two parcels weigh together, in kilograms?" % (
            K1, g1, K2, g2)
        one, two = "first parcel", "second parcel"
    kg = lambda x: "%s kg" % n(x)
    ans = kg(tot)
    wrong = [
        (kg(K1 + F(g1, 100) + w2), "This writes %d grams as if a kilogram had 100 grams. It has 1000, so %d grams is less than a tenth of a kilogram." % (g1, g1),
         "%d + %d ÷ 100 + %s" % (K1, g1, n(w2))),
        (kg(K1 + F(g1, 100) + K2 + F(g2, 100)), "This divides both gram amounts by 100. A kilogram is 1000 grams.",
         "%d + %d ÷ 100 + %d + %d ÷ 100" % (K1, g1, K2, g2)),
        (kg(F(g1 + g2, 1000)), "This adds only the grams and leaves out the %d kg and the %d kg." % (K1, K2),
         "%d ÷ 1000 + %d ÷ 1000" % (g1, g2)),
    ]
    hints = [
        "Write each weight in kilograms first. 1 kg is 1000 grams.",
        "%d grams is %d ÷ 1000 of a kilogram: count the places carefully, it is less than a tenth." % (g1, g1),
        "A similar one: 4 kg 8 g is 4.008 kg, and 1 kg 200 g is 1.2 kg, so together 5.208 kg.",
    ]
    steps = [
        "%d g = %d ÷ 1000 = %s kg, so the %s weighs %s kg." % (g1, g1, n(F(g1, 1000)), one, n(w1)),
        "%d g = %d ÷ 1000 = %s kg, so the %s weighs %s kg." % (g2, g2, n(F(g2, 1000)), two, n(w2)),
        "Total = %s + %s = %s kg." % (n(w1), n(w2), n(tot)),
        "So together they weigh %s." % ans,
    ]
    beats = [
        B("One weighs %d kilograms %d grams and the other %d kilograms %d grams. We want the total in kilograms." % (K1, g1, K2, g2),
          W("q", "%d kg %d g + %d kg %d g" % (K1, g1, K2, g2), "given", True),
          W("q2", "Total = ? kg", label=True)),
        B("How many grams make one kilogram?",
          ask=ASK(["1000", "100", "10"], 0, "A kilogram is 1000 grams, so grams are thousandths of a kilogram.", rot=k)),
        B("So %d grams is %d divided by 1000. The point moves three places left: %s." % (g1, g1, n(F(g1, 1000))),
          W("s1", "%d ÷ 1000 = %s" % (g1, n(F(g1, 1000)))), W("s2", "%d + %s = %s" % (K1, n(F(g1, 1000)), n(w1)))),
        B("And %d grams is %s, so the %s weighs %s kilograms." % (g2, n(F(g2, 1000)), two, n(w2)),
          W("s3", "%d ÷ 1000 = %s" % (g2, n(F(g2, 1000)))), W("s4", "%d + %s = %s" % (K2, n(F(g2, 1000)), n(w2)))),
        B("Line up the points and add: %s plus %s is %s." % (n(w1), n(w2), n(tot)),
          W("ans", "%s + %s = %s" % (n(w1), n(w2), n(tot)), "answer"), MARK("ans", n(tot))),
        B("Check in grams: %d plus %d is %d grams, which is %s kilograms." % (
            K1 * 1000 + g1, K2 * 1000 + g2, (K1 + K2) * 1000 + g1 + g2, n(tot)),
          W("c1", "%d + %d = %d" % (K1 * 1000 + g1, K2 * 1000 + g2, (K1 + K2) * 1000 + g1 + g2)),
          W("c2", "%d ÷ 1000 = %s" % ((K1 + K2) * 1000 + g1 + g2, n(tot)))),
        B("So they weigh %s kilograms. Grams are thousandths: %d grams is %s, not a tenth." % (n(tot), g1, n(F(g1, 1000)))),
    ]
    note = "Yes! %s + %s = %s kg." % (n(w1), n(w2), n(tot))
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("kg", K1, g1, K2, g2))


# ── 6. Estimating a cost (Medium) ────────────────────────────────────────────

ESTS = [("copies of a storybook", "copy"), ("school bags", "bag"), ("water bottles", "bottle"), ("lunch boxes", "box"),
        ("cricket balls", "ball")]


def m_estimate(rng, k):
    tpl = "ab"[k % 2]
    R = rng.choice([20, 30, 40, 50, 60, 70, 80, 90])
    delta = F(rng.choice([-1, 1]) * rng.randrange(25, 376, 5), 100)
    retry_unless(delta.denominator != 1)
    p = R + delta
    m = rng.choice([20, 30])
    nn = m + rng.choice([-2, -1, 1, 2])
    est = R * m
    true = p * nn
    other = R + 10 if delta > 0 else R - 10
    things, one = ESTS[rng.randrange(len(ESTS))]
    if tpl == "a":
        q = "A school buys %d %s at ₹%s each. Which is the best estimate of the total cost?" % (nn, things, mo(p))
    else:
        name, he, his, him = person(rng)
        q = "%s wants to buy %d %s at ₹%s each. About how much money does %s need? Choose the best estimate." % (name, nn, things, mo(p), he)
    if delta < 0:
        w1 = (rp(other * m), "This rounds ₹%s down to the ten below. It is nearer the ten above." % mo(p), "(%d − 10) × %d" % (R, m))
    else:
        w1 = (rp(other * m), "This rounds ₹%s up to the ten above. It is nearer the ten below." % mo(p), "(%d + 10) × %d" % (R, m))
    wrong = [
        w1,
        (rp(est * 10), "This writes one zero too many: %d × %d has fewer zeros than that." % (R, m), "%d × %d × 10" % (R, m)),
        (rp(F(est, 10)), "This drops a zero: %d × %d is more than that." % (R, m), "%d × %d ÷ 10" % (R, m)),
    ]
    # The keyed estimate must be the choice nearest the true cost.
    for t, _, _c in wrong:
        v = F(t[1:])
        retry_unless(abs(true - est) < abs(true - v))
    ans = rp(est)
    hints = [
        "Round each number to the nearest ten first.",
        "₹%s is about ₹%d and %d is about %d. Multiply the rounded numbers." % (mo(p), R, nn, m),
        # 500 can never be a choice here (m is 20 or 30), so the example never names one.
        "A similar one: 11 pens at ₹48.75 each. 11 is about 10 and ₹48.75 is about ₹50, so about 10 × 50 = ₹500.",
    ]
    steps = [
        "₹%s is nearest ₹%d, and %d is nearest %d." % (mo(p), R, nn, m),
        "Estimate = %d × %d = ₹%d." % (R, m, est),
        "So the best estimate is ₹%d." % est,
    ]
    beats = [
        B("%d %s cost %s rupees each. We want a good estimate of the total, not the exact cost." % (nn, things, mo(p)),
          W("q", "%d at ₹%s each: about how much?" % (nn, mo(p)), "given", True)),
        B("Round the price to the nearest ten. Is %s rupees nearer %d or %d?" % (mo(p), R, other),
          ask=ASK(["%d" % R, "%d" % other], 0,
                  "%s is closer to %d: the gap to %d is bigger." % (mo(p), R, other), rot=k)),
        B("So the price is about %d, and %d %s is about %d." % (R, nn, things, m),
          W("s1", "%s ≈ %d" % (mo(p), R)), W("s2", "%d ≈ %d" % (nn, m))),
        B("Multiply the rounded numbers, %d times %d. Leave the zero of %d aside: %d times %d is %d." % (R, m, R, R // 10, m, R // 10 * m),
          W("m1", "%d × %d = %d" % (R // 10, m, R // 10 * m))),
        B("Now put the zero back: %d times 10 is %d." % (R // 10 * m, est),
          W("ans", "%d × 10 = %d" % (R // 10 * m, est), "answer"), MARK("ans", "= %d" % est)),
        B("Check: the exact cost is %d times %s, which is %s. That is close to %d." % (nn, mo(p), mo(true), est),
          W("c1", "%d × %s = %s" % (nn, mo(p), mo(true)))),
        B("So the best estimate is %d rupees. Round first, then multiply." % est),
    ]
    note = "Yes! ₹%s is about ₹%d and %d is about %d, so about %d × %d = ₹%d." % (mo(p), R, nn, m, R, m, est)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("est", R, m, p, nn))


# ── 7. A calculator slip undone (Hard) ───────────────────────────────────────

def h_calc_slip(rng, k):
    tpl = "ab"[k % 2]
    name, he, his, him = person(rng)
    N = F(rng.randrange(101, 1000), 10)
    retry_unless(N.denominator != 1)
    R = 10 * N
    if tpl == "a":
        c = N / 10
        need(c == R / 100, "slip two ways")
        q = "%s had to divide a number by 10. By mistake %s multiplied it by 10 and got %s. What should %s answer have been?" % (name, he, n(R), his)
        wrong = [
            (n(R / 10), "This is the number %s started with. It still has to be divided by 10." % name, "%s ÷ 10" % n(R)),
            (n(R / 1000), "This divides by 10 one time too many.", "%s ÷ 1000" % n(R)),
            (n(R), "This is what %s got by mistake." % name, n(R)),
        ]
        div, last = 10, "Then divide it by 10"
    else:
        c = N / 100
        need(c == R / 1000, "slip two ways")
        q = "%s had to divide a number by 100. By mistake %s multiplied it by 10 and got %s. What should %s answer have been?" % (name, he, n(R), his)
        wrong = [
            (n(R / 10), "This is the number %s started with. It still has to be divided by 100." % name, "%s ÷ 10" % n(R)),
            (n(R / 100), "This divides %s by 100, but %s is ten times the number. Undo the slip first." % (n(R), n(R)), "%s ÷ 100" % n(R)),
            (n(R), "This is what %s got by mistake." % name, n(R)),
        ]
        div, last = 100, "Then divide it by 100"
    retry_unless(places(c) <= 3)
    ans = n(c)
    hints = [
        "First undo the slip to find the number %s started with." % name,
        "%s is 10 times the number, so divide it by 10. %s, as %s should have." % (n(R), last, he),
        "A similar one: to divide by 10, Ravi multiplied by 10 and got 37. The number was 3.7, so dividing by 10 gives 0.37.",
    ]
    steps = [
        "The number × 10 = %s, so the number = %s ÷ 10 = %s." % (n(R), n(R), n(N)),
        "%s ÷ %d = %s." % (n(N), div, n(c)),
        "So the answer should have been %s." % ans,
    ]
    beats = [
        B("%s had to divide a number by %d, but multiplied it by 10 and got %s." % (name, div, n(R)),
          W("q", "Number × 10 = %s" % n(R), "given", True),
          W("q2", "Number ÷ %d = ?" % div, label=True)),
        B("First find the number %s started with. How do we undo times 10?" % name,
          ask=ASK(["%s ÷ 10" % n(R), "%s × 10" % n(R), "%s − 10" % n(R)], 0,
                  "Dividing by 10 undoes multiplying by 10.", rot=k)),
        B("%s divided by 10 is %s. Every digit slides one place to the right." % (n(R), n(N)),
          W("s1", "%s ÷ 10 = %s" % (n(R), n(N))), NOTE("s1", "= %s" % n(N), "the number")),
        B("Now do what %s should have done: %s divided by %d is %s." % (name, n(N), div, n(c)),
          W("ans", "%s ÷ %d = %s" % (n(N), div, n(c)), "answer"), MARK("ans", "= %s" % n(c))),
        B("Check: %s times %d is %s, the number again." % (n(c), div, n(N)),
          W("c1", "%s × %d = %s" % (n(c), div, n(N)))),
        B("So the answer should have been %s. Undo the slip first, then do the right step." % n(c)),
    ]
    note = "Yes! The number is %s ÷ 10 = %s, and %s ÷ %d = %s." % (n(R), n(N), n(N), div, n(c))
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("slip", tpl, N))


# ── 8. Spotting a slip in someone's working (Hard) ───────────────────────────

def pad(x, k):
    """x with exactly k decimal places (to line up the points)."""
    s = n(x)
    if "." not in s:
        s += "."
    whole, frac = s.split(".")
    return whole + "." + frac.ljust(k, "0")


def h_error_spot(rng, k):
    tpl = "ab"[k % 2]
    name, he, his, him = person(rng)
    if tpl == "a":
        A = F(rng.randrange(21, 100), 10)
        Bv = F(rng.randrange(101, 1000), 100)
        retry_unless(A.denominator == 10 and Bv.denominator == 100)
        w = A / 10 + Bv
        true = A + Bv
        diff = true - w
        need(diff == F(9, 10) * A, "gap two ways")
        q = "%s worked out %s + %s and wrote %s. By how much is %s answer less than the true sum?" % (name, n(A), n(Bv), n(w), his)
        wrong = [
            (n(true), "This is the true sum itself. The question asks for the gap between it and %s's answer." % name, "%s + %s" % (n(A), n(Bv))),
            (n(true + w), "This adds %s's answer on instead of taking it away." % name, "%s + %s + %s" % (n(A), n(Bv), n(w))),
            (n(w), "This is %s's own answer." % name, n(w)),
        ]
        hints = [
            "Find the true sum first, then the gap between it and %s's answer." % name,
            "Line up the decimal points: write %s as %s before adding." % (n(A), pad(A, 2)),
            "A similar one: 3.2 + 1.45 is 3.20 + 1.45 = 4.65. Someone who wrote 1.77 is 4.65 − 1.77 = 2.88 short.",
        ]
        steps = [
            "True sum: %s + %s = %s." % (pad(A, 2), n(Bv), n(true)),
            "%s lined up the last digits, as if %s were %s." % (name, n(A), n(A / 10)),
            "Gap: %s − %s = %s." % (n(true), n(w), n(diff)),
            "So %s's answer is %s less." % (name, n(diff)),
        ]
        beats = [
            B("%s added %s and %s and wrote %s. How far is that below the true sum?" % (name, n(A), n(Bv), n(w)),
              W("q", "%s + %s: %s wrote %s" % (n(A), n(Bv), name, n(w)), "given", True),
              W("q2", "True sum − %s = ?" % n(w), label=True)),
            B("When we add decimals, what must we line up?",
              ask=ASK(["the points", "the last digits", "the first digits"], 0,
                      "Tenths go under tenths, so the points must line up.", rot=k)),
            B("Write %s as %s so both have two places, then add: the true sum is %s." % (n(A), pad(A, 2), n(true)),
              W("s1", "%s + %s = %s" % (pad(A, 2), n(Bv), n(true))), NOTE("s1", "= %s" % n(true), "true sum")),
            B("The gap is the true sum take away %s's answer: %s minus %s is %s." % (name, n(true), n(w), n(diff)),
              W("ans", "%s − %s = %s" % (n(true), n(w), n(diff)), "answer"), MARK("ans", "= %s" % n(diff))),
            B("Where did %s come from? %s lined up the last digits, so %s acted like %s." % (n(w), name, n(A), n(A / 10)),
              W("c1", "%s + %s = %s" % (n(A / 10), n(Bv), n(w)))),
            B("So the answer is %s less. Always line up the points, not the last digits." % n(diff)),
        ]
        note = "Yes! The true sum is %s + %s = %s, and %s − %s = %s." % (pad(A, 2), n(Bv), n(true), n(true), n(w), n(diff))
        key = ("errA", A, Bv)
    else:
        x = F(rng.randrange(11, 100), 10)
        y = F(rng.randrange(2, 10), 10)
        retry_unless(x.denominator == 10)
        true = x * y
        w = true * 10
        diff = w - true
        need(diff == 9 * true, "gap two ways")
        xi, yi = int(x * 10), int(y * 10)
        q = "%s worked out %s × %s and wrote %s. By how much is %s answer more than the true product?" % (name, n(x), n(y), n(w), his)
        wrong = [
            (n(true), "This is the true product itself. The question asks how much bigger %s's result is." % name, "%s × %s" % (n(x), n(y))),
            (n(w + true), "This adds the true product to %s's answer instead of taking it away." % name, "%s + %s × %s" % (n(w), n(x), n(y))),
            (n(w), "This is %s's own answer." % name, n(w)),
        ]
        hints = [
            "Work out the true product first, then the gap.",
            "Multiply %d × %d, then count the decimal places in %s and %s: one each, so two in all." % (xi, yi, n(x), n(y)),
            "A similar one: 0.3 × 0.2. 3 × 2 = 6 and there are two places, so 0.06. Someone who wrote 0.6 is 0.54 too big.",
        ]
        steps = [
            "Whole numbers first: %d × %d = %d." % (xi, yi, xi * yi),
            "Two decimal places in all, so %s × %s = %s." % (n(x), n(y), n(true)),
            "Gap: %s − %s = %s." % (n(w), n(true), n(diff)),
            "So %s's answer is %s too big." % (name, n(diff)),
        ]
        beats = [
            B("%s multiplied %s by %s and wrote %s. How much too big is that?" % (name, n(x), n(y), n(w)),
              W("q", "%s × %s: %s wrote %s" % (n(x), n(y), name, n(w)), "given", True),
              W("q2", "%s − true product = ?" % n(w), label=True)),
            B("Multiply without the points first: %d times %d is %d." % (xi, yi, xi * yi), W("s0", "%d × %d = %d" % (xi, yi, xi * yi))),
            B("How many decimal places must the product have?",
              ask=ASK(["2", "1", "3"], 0, "%s has one place and %s has one place, so the product has two." % (n(x), n(y)), rot=k)),
            B("So the true product is %s." % n(true), W("s1", "%s × %s = %s" % (n(x), n(y), n(true))), NOTE("s1", "= %s" % n(true), "true product")),
            B("The gap: %s minus %s is %s." % (n(w), n(true), n(diff)),
              W("ans", "%s − %s = %s" % (n(w), n(true), n(diff)), "answer"), MARK("ans", "= %s" % n(diff))),
            B("%s's answer has only one decimal place, so it is 10 times too big: %s times 10 is %s." % (name, n(true), n(w)),
              W("c1", "%s × 10 = %s" % (n(true), n(w)))),
            B("So it is %s too big. Count the decimal places in both numbers." % n(diff)),
        ]
        note = "Yes! %s × %s = %s, and %s − %s = %s." % (n(x), n(y), n(true), n(w), n(true), n(diff))
        key = ("errB", x, y)
    ans = n(diff)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=key)


# ── 9. What is left after two kinds of use (Hard) ────────────────────────────

def h_left(rng, k):
    tpl = "ab"[k % 2]
    if tpl == "a":
        L = rng.choice(range(20, 51))
        n1, a = rng.choice(range(3, 9)), F(rng.randrange(125, 280, 5), 100)
        n2, b = rng.choice(range(2, 7)), F(rng.randrange(75, 230, 5), 100)
        u, thing, p1, p2, unit_sp = "m", "cloth", "shirts", "kurtas", "metres"
        name, he, his, him = person(rng)
        q = "A tailor has %d m of cloth. %s makes %d shirts using %s m each and %d kurtas using %s m each. How much cloth is left?" % (
            L, cap(he), n1, n(a), n2, n(b))
    else:
        L = rng.choice(range(40, 91))
        n1, a = rng.choice(range(8, 21)), F(rng.choice([125, 150, 175, 225, 250, 275]), 100)
        n2, b = rng.choice(range(6, 21)), F(rng.choice([25, 50, 75, 35, 45, 65]), 100)
        u, thing, p1, p2, unit_sp = "litres", "milk", "bottles", "packets", "litres"
        q = "A dairy has %d litres of milk. It fills %d bottles of %s litres each and %d packets of %s litres each. How much milk is left?" % (
            L, n1, n(a), n2, n(b))
    A = n1 * a
    Bv = n2 * b
    U = A + Bv
    X = L - U
    retry_unless(X >= 1 and a.denominator != 1 and b.denominator != 1 and A.denominator != 1)
    need(X == L - sum([a] * n1) - sum([b] * n2), "left two ways")
    un = lambda x: "%s %s" % (n(x), u)
    ans = un(X)
    wrong = [
        (un(L - (a + b)), "This takes away one of each only. There are %d %s and %d %s." % (n1, p1, n2, p2),
         "%d − (%s + %s)" % (L, n(a), n(b))),
        (un(U), "This is the %s used. The question asks how much is left." % thing, "%d × %s + %d × %s" % (n1, n(a), n2, n(b))),
        (un(L - A), "This leaves out the %s for the %s." % (thing, p2), "%d − %d × %s" % (L, n1, n(a))),
    ]
    hints = [
        "Find how much goes into the %s and into the %s, add them, then take the total from %d." % (p1, p2, L),
        "The %s use %d × %s and the %s use %d × %s." % (p1, n1, n(a), p2, n2, n(b)),
        "A similar one: 10 m of ribbon, 3 pieces of 1.5 m and 2 pieces of 0.75 m use 4.5 + 1.5 = 6 m, leaving 4 m.",
    ]
    steps = [
        "%s: %d × %s = %s %s." % (cap(p1), n1, n(a), n(A), u),
        "%s: %d × %s = %s %s." % (cap(p2), n2, n(b), n(Bv), u),
        "Used: %s + %s = %s %s." % (n(A), n(Bv), n(U), u),
        "Left: %d − %s = %s %s." % (L, n(U), n(X), u),
        "So %s of %s is left." % (ans, thing),
    ]
    beats = [
        B("There are %d %s of %s. %d %s take %s each and %d %s take %s each. How much is left?" % (
            L, unit_sp, thing, n1, p1, n(a), n2, p2, n(b)),
          W("q", "%d %s of %s" % (L, u, thing), "given", True),
          W("q1", "%d × %s %s, %d × %s %s" % (n1, n(a), u, n2, n(b), u), label=True),
          W("q2", "Left = ?", label=True)),
        B("First the %s: %d times %s is %s." % (p1, n1, n(a), n(A)), W("s1", "%d × %s = %s" % (n1, n(a), n(A)))),
        B("Then the %s: %d times %s is %s." % (p2, n2, n(b), n(Bv)), W("s2", "%d × %s = %s" % (n2, n(b), n(Bv)))),
        B("What do we do with these two amounts?",
          ask=ASK(["add them: that is all the %s used" % thing, "take one from the other", "multiply them"], 0,
                  "Both amounts are used up, so together they are what is used.", rot=k)),
        B("%s plus %s is %s used." % (n(A), n(Bv), n(U)),
          W("s3", "%s + %s = %s" % (n(A), n(Bv), n(U))), NOTE("s3", "= %s" % n(U), "used")),
        B("What is left is %d take away %s: that is %s." % (L, n(U), n(X)),
          W("ans", "%d − %s = %s" % (L, n(U), n(X)), "answer"), MARK("ans", "= %s" % n(X))),
        B("Check: used and left together make %d. %s plus %s is %d." % (L, n(U), n(X), L), W("c1", "%s + %s = %d" % (n(U), n(X), L))),
        B("So %s %s of %s is left. Work out each use, add them, then take away." % (n(X), unit_sp, thing)),
    ]
    note = "Yes! %s + %s = %s %s used, and %d − %s = %s %s." % (n(A), n(Bv), n(U), u, L, n(U), n(X), u)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("left", tpl, L, n1, a, n2, b))


# ── 10. Ordering decimals, fractions and per cents (Hard) ────────────────────

FRACS = [F(a, d) for d in (8, 20, 25, 40) for a in range(1, d) if F(a, d).denominator == d and F(1, 5) < F(a, d) < F(9, 10)]


def h_order(rng, k):
    tpl = "ab"[k % 2]
    f = rng.choice(FRACS)
    pct = int(f * 100) + rng.choice([-3, -2, -1, 1, 2, 3])
    retry_unless(F(pct, 100) != f and 10 < pct < 95)
    d1 = F(int(f * 10 + rng.choice([0, 1])), 10)
    d2 = d1 - F(rng.choice([1, 2, 3, 4, 6, 7, 8, 9]), 1000)
    vals = {"frac": f, "pct": F(pct, 100), "d1": d1, "d2": d2}
    retry_unless(len(set(vals.values())) == 4 and d2 > 0 and d1 > 0)
    # Every value must sit within a tenth of the others, so the trap is real.
    retry_unless(max(vals.values()) - min(vals.values()) <= F(1, 10))
    text = {"frac": "%d/%d" % (f.numerator, f.denominator), "pct": "%d%%" % pct, "d1": n(d1), "d2": n(d2)}
    calc = {"frac": text["frac"], "pct": str(pct), "d1": n(d1), "d2": n(d2)}
    dec = {kk: pad(v, 3) for kk, v in vals.items()}
    order = sorted(vals, key=lambda kk: vals[kk], reverse=True)
    keyk = order[0] if tpl == "a" else order[-1]
    word = "greatest" if tpl == "a" else "smallest"
    more = "bigger" if tpl == "a" else "smaller"
    listed = [text[kk] for kk in ("d2", "frac", "pct", "d1")]
    rng.shuffle(listed)
    q = "Which of these numbers is the %s: %s, %s, %s or %s?" % (word, listed[0], listed[1], listed[2], listed[3])
    notes = {
        "frac": "%s is %d ÷ %d = %s as a decimal, and another choice is %s." % (text["frac"], f.numerator, f.denominator, dec["frac"], more),
        "pct": "%s means %d hundredths, which is %s. The %d only looks %s; another choice is %s." % (
            text["pct"], pct, n(F(pct, 100)), pct, "big" if tpl == "a" else "small", more),
        "d1": "%s is %s with the empty places filled with zeros, and another choice is %s." % (text["d1"], dec["d1"], more),
        "d2": ("More digits does not make a decimal bigger: compare the tenths first, then the hundredths."
               if tpl == "a" else "%s is %s; compare the tenths first, then the hundredths, and another choice is smaller." % (text["d2"], dec["d2"])),
    }
    ans = text[keyk]
    wrong = [(text[kk], notes[kk], calc[kk]) for kk in ("d2", "pct", "frac", "d1") if kk != keyk]
    conv = "As decimals: %s = %d ÷ %d = %s, and %s = %d ÷ 100 = %s." % (text["frac"], f.numerator, f.denominator, n(f), text["pct"], pct, n(F(pct, 100)))
    filled = ", ".join("%s" % dec[kk] for kk in order)
    hints = [
        "Write all four numbers as decimals with the same number of places, then compare.",
        "%s = %d ÷ %d and %s = %d ÷ 100. Then fill with zeros to three places." % (text["frac"], f.numerator, f.denominator, text["pct"], pct),
        "A similar one: 0.7, 3/4 and 72% are 0.700, 0.750 and 0.720, so 3/4 is the greatest and 0.7 the smallest.",
    ]
    steps = [
        conv,
        "To three places, largest first: %s." % filled,
        "So the %s is %s." % (word, ans),
    ]
    rel = " > ".join(dec[kk] for kk in order)
    beats = [
        B("Which is the %s of these four numbers?" % word,
          W("q", "%s of %s ?" % (cap(word), ", ".join(listed)), "given", True)),
        B("They are written in different ways. First make them all decimals. %d divided by %d is %s." % (f.numerator, f.denominator, n(f)),
          W("s1", "%d ÷ %d = %s" % (f.numerator, f.denominator, n(f)))),
        B("And %d per cent is %d hundredths, which is %s." % (pct, pct, n(F(pct, 100))),
          W("s2", "%d ÷ 100 = %s" % (pct, n(F(pct, 100))))),
        B("To compare decimals, what do we look at first?",
          ask=ASK(["the tenths", "how many digits", "the last digit"], 0,
                  "The place with the biggest worth decides first: the tenths, then the hundredths.", rot=k)),
        B("Fill them all to three places and put them in order, largest first.",
          W("s3", rel)),
        B("So the %s is %s." % (word, ans.replace("%", " per cent").replace("/", " over ")),
          W("ans", "%s = %s" % (cap(word), ans), "answer", True), MARK("ans", ans)),
        B("A longer decimal is not always bigger, and a per cent is a number of hundredths. Compare them as decimals."),
        B("So the %s is %s." % (word, ans.replace("%", " per cent").replace("/", " over "))),
    ]
    note = "Yes! As decimals they are %s, so %s is the %s." % (filled, ans, word)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("ord", tpl, f, pct, d1, d2))


# (type id, difficulty, how many, function)
TYPES = [
    ("change-from-a-note", "Medium", 5, m_change),
    ("unit-rate", "Medium", 5, m_unit_rate),
    ("dozens", "Medium", 4, m_dozen),
    ("fraction-to-per-cent", "Medium", 4, m_frac_percent),
    ("decimal-of-a-unit", "Medium", 3, m_unit_time),
    ("estimate", "Medium", 4, m_estimate),
    ("calculator-slip", "Hard", 5, h_calc_slip),
    ("spot-the-slip", "Hard", 4, h_error_spot),
    ("what-is-left", "Hard", 5, h_left),
    ("order-mixed-forms", "Hard", 3, h_order),
    ("decimal-of-a-unit", "Hard", 3, h_unit_kg),
]

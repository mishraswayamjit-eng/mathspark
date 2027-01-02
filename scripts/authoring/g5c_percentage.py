"""Grade 5 Percentage & Money: exam-level Medium and Hard questions (round two, G5C), computed here.

Per cent change, spending in turn, the whole from a part, a bill with a discount, a per cent of
a per cent, pass marks, population change, the price before a rise or a discount, a rise then a
cut, and "by what per cent more or less", in Indian contexts.

Each type function draws clean numbers, computes the answer exactly (integers and Fraction),
builds each wrong choice as a slip (text, note, calc): `calc` is the slip's arithmetic with the
question's numbers, and the build recomputes it from the string (examlib.strict_problems). The
answer is re-derived a second way and asserted. The lessons follow the bar board's served
shapes: "10% of N = t" then "p% of N = k × t", the rest, a check that adds the parts back to the
whole; and for the whole from a part, "the whole = 100%", one per cent, then 100 of them.
"""
from fractions import Fraction as F

from examlib import ASK, B, MARK, NOTE, W, item, n, need, person, retry_unless

NODE = "gr5_percentage"


def rs(x):
    return "₹" + n(x)


def pc(x):
    return n(x) + "%"


def whole(x):
    return F(x).denominator == 1


def short(x, places=2):
    return (F(x) * 10 ** places).denominator == 1


def pct_of(p, X, lid):
    """Board lines and words for p% of X, the way served lessons write it. Returns (ops, say, value)."""
    v = F(p * X, 100)
    retry_unless(whole(v))
    v = int(v)
    if p == 50:
        return [W(lid, "50%% of %d = %d ÷ 2 = %d" % (X, X, v))], "50 per cent is a half: %d divided by 2 is %d." % (X, v), v
    if p == 25:
        return [W(lid, "25%% of %d = %d ÷ 4 = %d" % (X, X, v))], "25 per cent is a quarter: %d divided by 4 is %d." % (X, v), v
    if p == 10:
        return [W(lid, "10%% of %d = %d ÷ 10 = %d" % (X, X, v))], "10 per cent is a tenth: %d divided by 10 is %d." % (X, v), v
    retry_unless(p % 10 == 0 and X % 10 == 0)
    t = X // 10
    k = p // 10
    return ([W(lid + "a", "10%% of %d = %d" % (X, t)), W(lid, "%d%% of %d = %d × %d = %d" % (p, X, k, t, v))],
            "10 per cent of %d is %d, so %d per cent is %d times %d, which is %d." % (X, t, p, k, t, v), v)


def tens(lo, hi):
    return [p for p in range(lo, hi + 1, 10)]


# ── 1. Per cent rise or fall (Medium) ────────────────────────────────────────

ITEMS = ["school bag", "cricket bat", "ceiling fan", "pressure cooker", "bicycle", "pair of shoes", "mixer", "water bottle"]


def m_change(rng, k):
    tpl = "ab"[k % 2]
    u = rng.choice(range(2, 25))
    O = 100 * u
    p = rng.choice([5, 8, 10, 12, 15, 20, 25, 30, 40, 50, 60]) if tpl == "a" else rng.choice([5, 8, 10, 12, 15, 20, 25, 30, 40, 50, 60, 75])
    d = u * p
    N = O + d if tpl == "a" else O - d
    need(F(abs(N - O) * 100, O) == p and F(d, u) == p, "per cent two ways")
    of_new = F(d * 100, N)
    ratio = F(N * 100, O)
    thing = rng.choice(ITEMS)
    word = "profit" if tpl == "a" else "discount"
    old, new = ("cost price", "selling price") if tpl == "a" else ("marked price", "sale price")
    wrong = []
    if tpl == "a":
        name, he, his, him = person(rng)
        q = "%s buys a %s for %s and sells it for %s. What is %s profit per cent?" % (name, thing, rs(O), rs(N), his)
        if short(of_new, 1):
            wrong.append((pc(of_new), "This compares the profit with the selling price. Profit per cent is always compared with the cost price.", "(%d − %d) ÷ %d × 100" % (N, O, N)))
        wrong += [
            (pc(d), "This is the profit in rupees, not a per cent. Compare the profit with the cost price.", "%d − %d" % (N, O)),
            (pc(ratio), "This is the selling price as a per cent of the cost price. The profit is only the part above 100%.", "%d ÷ %d × 100" % (N, O)),
            (pc(F(d, O)), "This compares the profit with the cost price but stops before making it out of 100. Multiply by 100.", "(%d − %d) ÷ %d" % (N, O, O)),
        ]
    else:
        q = "In a sale, a %s marked %s is sold for %s. What is the discount per cent?" % (thing, rs(O), rs(N))
        if short(of_new, 1):
            wrong.append((pc(of_new), "This compares the discount with the sale price. A discount per cent is compared with the marked price.", "(%d − %d) ÷ %d × 100" % (O, N, N)))
        wrong += [
            (pc(d), "This is the discount in rupees, not a per cent. Compare it with the marked price.", "%d − %d" % (O, N)),
            (pc(ratio), "This is the sale price as a per cent of the marked price. The discount is the part missing from 100%.", "%d ÷ %d × 100" % (N, O)),
            (pc(F(d, O)), "This compares the discount with the marked price but stops before making it out of 100. Multiply by 100.", "(%d − %d) ÷ %d" % (O, N, O)),
        ]
    ans = pc(p)
    hints = [
        "First find the %s in rupees. Then compare it with the %s." % (word, old),
        "1%% of the %s %s is ₹%d. How many of those make the %s?" % (old, rs(O), u, word),
        "A similar one: bought for ₹400 and sold for ₹460. The profit is ₹60, and 1% of ₹400 is ₹4, so the profit is 60 ÷ 4 = 15%.",
    ]
    steps = [
        "%s = %d − %d = ₹%d." % (word.capitalize(), max(O, N), min(O, N), d),
        "1%% of the %s = %d ÷ 100 = ₹%d." % (old, O, u),
        "%d ÷ %d = %d, so the %s is %d%%." % (d, u, p, word, p),
        "So the %s is %s." % (word, ans),
    ]
    beats = [
        B(("The %s is bought for %d rupees and sold for %d rupees. We want the %s as a per cent." if tpl == "a" else "The %s is marked %d rupees and sold for %d rupees. We want the %s as a per cent.") % (thing, O, N, word),
          W("q", ("Cost price %s, sold for %s" if tpl == "a" else "Marked %s, sold for %s") % (rs(O), rs(N)), "given", True), W("q2", "%s = ? %%" % word.capitalize(), label=True)),
        B("First the %s in rupees: %d minus %d is %d." % (word, max(O, N), min(O, N), d),
          W("s1", "%d − %d = %d" % (max(O, N), min(O, N), d)), NOTE("s1", "= %d" % d, "the %s" % word)),
        B("To make it a per cent, which price do we compare it with?",
          ask=ASK(["the %s, %s" % (old, rs(O)), "the %s, %s" % (new, rs(N)), "the %s itself" % word], 0,
                  "A %s per cent is always measured against where it started: the %s." % (word, old), rot=k)),
        B("The %s is 100 per cent, so 1 per cent of it is %d divided by 100, which is %d." % (old, O, u),
          *([W("l1", "%s = 100%%" % old.capitalize(), label=True)] if tpl == "a" else []), W("s2", "%d ÷ 100 = %d" % (O, u))),
        B("How many lots of %d make %d? %d divided by %d is %d." % (u, d, d, u, p), W("s3", "%d ÷ %d = %d" % (d, u, p))),
        B("So the %s is %d per cent." % (word, p), W("ans", "%s = %d%%" % (word.capitalize(), p), "answer", True), MARK("ans", "%d%%" % p)),
        B("Check: %d per cent of %d is %d lots of %d, which is %d, and %d %s %d is %d, the price it sold for." % (p, O, p, u, d, O, "plus" if tpl == "a" else "minus", d, N),
          W("c1", "%d%% of %d = %d × %d = %d" % (p, O, p, u, d)), W("c2", "%d %s %d = %d" % (O, "+" if tpl == "a" else "−", d, N))),
        B("So for a %s per cent: find the %s in rupees, then see how many 1 per cents of the %s fit into it." % (word, word, old)),
    ]
    note = "Yes! The %s is ₹%d, 1%% of ₹%d is ₹%d, and %d ÷ %d = %d, so %d%%." % (word, d, O, u, d, u, p, p)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("chg", O, p, tpl))


# ── 2. Spending in turn (Medium: two per cents; Hard: then a fixed amount) ───

GIFTS = ["as a Diwali gift", "as a birthday gift", "as Pongal gift money", "for the school fair", "from selling rakhis"]
BUYS = [("a book", "some colour pencils"), ("a cricket ball", "a water bottle"), ("a kite", "some manjha"),
        ("bangles", "sweets"), ("a storybook", "a puzzle"), ("a geometry box", "some pens")]


def spend_common(rng, hard):
    M = rng.choice(range(10, 61)) * 100
    a = rng.choice([10, 20, 25, 30, 40, 50])
    b = rng.choice([10, 20, 25, 30, 40, 50])
    s1 = F(a * M, 100)
    r = M - s1
    s2 = F(b * r, 100)
    retry_unless(whole(s1) and whole(s2) and int(r) % 10 == 0)
    s1, r, s2 = int(s1), int(r), int(s2)
    L = r - s2
    need(L == M * (100 - a) * (100 - b) // 10000 and L * 10000 == M * (100 - a) * (100 - b), "left two ways")
    return M, a, b, s1, r, s2, L


def spend(rng, k, hard):
    tpl = "ab"[k % 2]
    M, a, b, s1, r, s2, L = spend_common(rng, hard)
    name, he, his, him = person(rng)
    x, y = rng.choice(BUYS)
    if hard:
        c = rng.choice(range(2, 20)) * 10
        retry_unless(c < L)
        final = L - c
        tail_q = " Then %s pays ₹%d for %s. How much money does %s have left?" % (he, c, rng.choice(["a cinema ticket", "a taxi ride", "snacks", "a gift for a friend"]), he)
    else:
        final = L
        tail_q = " How much money does %s have left?" % he
    q = "%s gets %s %s. %s spends %d%% of it on %s and then %d%% of the money left on %s.%s" % (
        name, rs(M), rng.choice(GIFTS), he.capitalize(), a, x, b, y, tail_q)
    ans = rs(final)
    tail_c = " − %d" % c if hard else ""
    tail_n = " − %d" % c if hard else ""
    both = M - (a + b) * M // 100
    retry_unless((a + b) * M % 100 == 0 and a + b < 100)
    of_whole = M - s1 - b * M // 100
    retry_unless(b * M % 100 == 0)
    wrong = [
        (rs(both - (c if hard else 0)), "This takes %d%% and %d%% both of the whole %s. The %d%% is of the money left after the first spend." % (a, b, rs(M), b),
         "%d − (%d + %d) × %d ÷ 100%s" % (M, a, b, M, tail_c)),
        (rs(of_whole - (c if hard else 0)), "This takes the second %d%% of the whole %s. It is %d%% of what was left, ₹%d." % (b, rs(M), b, r),
         "%d − %d − %d × %d ÷ 100%s" % (M, s1, b, M, tail_c)),
        (rs(r - (c if hard else 0)), "This stops after the first spend. %s still spends %d%% of the rest." % (he.capitalize(), b), "%d − %d%s" % (M, s1, tail_n)),
        (rs(s2), "This is what the second spend costs, not what is left.", "%d × %d ÷ 100" % (r, b)),
    ]
    if hard:
        wrong.append((rs(L), "This forgets the ₹%d paid at the end." % c, "%d − %d" % (r, s2)))
    hints = [
        "Work in order. Each per cent belongs to the money there is at that moment.",
        "After the first spend %s has %s − %d%% of it. The %d%% is of that new amount." % (he, rs(M), a, b),
        "A similar one: ₹1000, spend 20%, then 50% of the rest. 20% of 1000 is 200, leaving 800; half of 800 is 400, leaving ₹400.",
    ]
    steps = [
        "First spend: %d%% of %d is ₹%d, leaving %d − %d = ₹%d." % (a, M, s1, M, s1, r),
        "Second spend: %d%% of %d is ₹%d." % (b, r, s2),
        "Left = %d − %d = ₹%d." % (r, s2, L),
    ]
    if hard:
        steps.append("After the ₹%d: %d − %d = ₹%d." % (c, L, c, final))
    steps.append("So %s has %s left." % (name, ans))
    o1, say1, _ = pct_of(a, M, "s1")
    o2, say2, _ = pct_of(b, r, "s3")
    beats = [
        B("%s has %d rupees, spends %d per cent, then %d per cent of what is left%s." % (name, M, a, b, ", then %d rupees more" % c if hard else ""),
          W("q", "%s: %d%% on %s; %d%% of the rest%s" % (rs(M), a, x, b, "; then ₹%d" % c if hard else ""), "given", True)),
        B("First spend. " + say1, *o1),
        B("%d minus %d is %d rupees left." % (M, s1, r), W("s2", "%d − %d = %d" % (M, s1, r))),
        B("Now the second spend: %d per cent of which amount?" % b,
          ask=ASK(["of %d, the money left" % r, "of %d, the whole" % M, "of %d, the first spend" % s1], 0,
                  "The story says %d per cent of the money left, so it is a per cent of %d." % (b, r), rot=k)),
        B(say2, *o2),
    ]
    if hard:
        beats.append(B("%d minus %d is %d." % (r, s2, L), W("s4", "%d − %d = %d" % (r, s2, L))))
        beats.append(B("Then %d rupees more: %d minus %d is %d rupees left." % (c, L, c, final),
                       W("s5", "%d − %d = %d" % (L, c, final), "answer")))
        beats.append(B("Check: everything spent and the money left add back to %d." % M,
                       W("c1", "%d + %d + %d + %d = %d" % (s1, s2, c, final, M))))
    else:
        beats.append(B("%d minus %d is %d rupees left." % (r, s2, L), W("s4", "%d − %d = %d" % (r, s2, L), "answer")))
        beats.append(B("Check: the two spends and the money left add back to %d." % M,
                       W("c1", "%d + %d + %d = %d" % (s1, s2, L, M))))
    beats.append(B("So %s has %d rupees left. Each per cent is of the money there at that moment, not always the first amount." % (name, final)))
    note = ("Yes! %d%% of ₹%d is ₹%d, leaving ₹%d; %d%% of that is ₹%d, leaving ₹%d%s." % (
        a, M, s1, r, b, s2, L, ", and ₹%d after the last ₹%d" % (final, c) if hard else ""))
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("spend", M, a, b, hard))


def m_spend(rng, k):
    return spend(rng, k, False)


def h_spend(rng, k):
    return spend(rng, k, True)


# ── 3. The whole from a part (Medium) ────────────────────────────────────────

WHOLES = [
    ("children in a school walk to school", "children walk", "children in the school", "All the children"),
    ("seats in a hall are filled", "seats are filled", "seats in the hall", "All the seats"),
    ("mangoes in a basket are ripe", "mangoes are ripe", "mangoes in the basket", "All the mangoes"),
    ("people in a village have a bank account", "people have an account", "people in the village", "All the people"),
    ("trees in a park are neem trees", "trees are neem trees", "trees in the park", "All the trees"),
]


def m_whole(rng, k):
    tpl = "ab"[k % 2]
    p = rng.choice([4, 5, 8, 12, 15, 24, 25, 35, 45, 60, 75])
    u = rng.choice(range(3, 41))
    T = 100 * u
    P = p * u
    need(F(P * 100, p) == T and F(p * T, 100) == P, "whole two ways")
    story, short_s, all_s, All = WHOLES[rng.randrange(len(WHOLES))]
    if tpl == "a":
        q = "%d%% of the %s. If %d %s, how many %s are there?" % (p, story, P, short_s, all_s)
    else:
        q = "Exactly %d %s, and this is %d%% of all of them. How many %s are there?" % (P, short_s, p, all_s)
    ans = "%d" % T
    slip_of = F(P * p, 100)
    slip_rest = F(P * 100, 100 - p)
    retry_unless(short(slip_of) and short(slip_rest))
    wrong = [
        (n(slip_of), "This takes %d%% of %d. But %d is already the %d%%: it is part of the whole." % (p, P, P, p), "%d × %d ÷ 100" % (P, p)),
        (n(slip_rest), "This treats %d as the ones left over, the part that is not %d%%. But %d is the %d%% part itself." % (P, p, P, p), "%d ÷ (100 − %d) × 100" % (P, p)),
        (n(F(P, p)), "This is only 1%% of the whole. Multiply it by 100 to get all of them.".replace("%%", "%"), "%d ÷ %d" % (P, p)),
        (n(P + p), "This adds the per cent to the number. A per cent is a part out of every 100.", "%d + %d" % (P, p)),
    ]
    hints = [
        "The whole is 100%%. You know what %d%% of it is." % p,
        "If %d%% is %d, find what 1%% is, then 100%%." % (p, P),
        "A similar one: 30% of a number is 90. Then 1% is 90 ÷ 30 = 3, and 100% is 300.",
    ]
    steps = [
        "%d%% of the whole = %d." % (p, P),
        "1%% = %d ÷ %d = %d." % (P, p, u),
        "100%% = 100 × %d = %d." % (u, T),
        "So there are %d %s." % (T, all_s),
    ]
    beats = [
        B("%d per cent of them is %d. How many are there in all?" % (p, P),
          W("q", "%d%% of the %s = %d" % (p, all_s, P), "given", True), W("q2", "%s = ?" % All, label=True)),
        B("All of them together are 100 per cent.", W("l1", "%s = 100%%" % All, label=True)),
        B("%d is the %d per cent part. What is 1 per cent?" % (P, p),
          ask=ASK(["%d ÷ %d" % (P, p), "%d × %d" % (P, p), "%d − %d" % (P, p)], 0,
                  "%d per cent shares %d into %d equal parts, so divide by %d." % (p, P, p, p), rot=k)),
        B("%d divided by %d is %d. That is 1 per cent." % (P, p, u), W("s1", "%d ÷ %d = %d" % (P, p, u))),
        B("100 per cent is 100 times that: 100 times %d is %d." % (u, T), W("s2", "100 × %d = %d" % (u, T))),
        B("So there are %d in all." % T, W("ans", "%s = %d" % (All, T), "answer", True), MARK("ans", "%d" % T)),
        B("Check: %d per cent of %d is %d. It matches." % (p, T, P), W("c1", "%d%% of %d = %d" % (p, T, P))),
        B("So to find the whole from a part: find 1 per cent, then 100 per cent."),
    ]
    note = "Yes! 1%% is %d ÷ %d = %d, so 100%% is %d." % (P, p, u, T)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("whole", p, u))


# ── 4. A bill with a discount, then the change (Medium) ──────────────────────

SHOP = [("boxes of sparklers", "box"), ("packets of rangoli colours", "packet"), ("notebooks", "notebook"),
        ("cups of sugarcane juice", "cup"), ("kites", "kite"), ("plates of pani puri", "plate")]


def m_bill(rng, k):
    tpl = "ab"[k % 2]
    what, one = rng.choice(SHOP)
    cnt = rng.choice(range(4, 13))
    c = rng.choice(range(15, 96, 5))
    bill = cnt * c
    d = rng.choice([10, 20])
    retry_unless(bill % 10 == 0)
    disc = bill * d // 100
    paid = bill - disc
    note_ = rng.choice([500, 1000, 2000])
    retry_unless(paid < note_ and bill < note_)
    ch = note_ - paid
    need(ch == note_ - bill * (100 - d) // 100, "change two ways")
    name, he, his, him = person(rng)
    q = "%s buys %d %s at ₹%d each. The shop gives %d%% off the whole bill. %s pays with a ₹%d note. How much change does %s get?" % (
        name, cnt, what, c, d, he.capitalize(), note_, he)
    ans = rs(ch)
    wrong = [
        (rs(note_ - bill), "This forgets the %d%% off. The discount makes the bill smaller, so the change is bigger." % d, "%d − %d × %d" % (note_, cnt, c)),
        (rs(paid), "This is what %s pays after the discount, not the change." % he, "%d − %d" % (bill, disc)),
        (rs(note_ - bill - disc), "This takes the discount off the change. It comes off the bill, so it adds to the change.", "%d − %d − %d" % (note_, bill, disc)),
        (rs(note_ - (bill - c * d // 100)) if (c * d) % 100 == 0 else rs(disc),
         "This takes %d%% off only one %s. The discount is on the whole bill." % (d, one) if (c * d) % 100 == 0 else "This is only the discount.",
         "%d − (%d − %d × %d ÷ 100)" % (note_, bill, c, d) if (c * d) % 100 == 0 else "%d × %d ÷ 100" % (bill, d)),
    ]
    hints = [
        "Find the whole bill first, take the discount off it, then work out the change.",
        "The bill is %d × ₹%d. %d%% of the bill comes off." % (cnt, c, d),
        "A similar one: 5 pens at ₹40 make ₹200. 10% off is ₹20, so ₹180 is paid, and a ₹500 note gets ₹320 back.",
    ]
    steps = [
        "Bill = %d × %d = ₹%d." % (cnt, c, bill),
        "Discount: %d%% of %d is ₹%d, so %s pays %d − %d = ₹%d." % (d, bill, disc, he, bill, disc, paid),
        "Change = %d − %d = ₹%d." % (note_, paid, ch),
        "So %s gets %s back." % (he, ans),
    ]
    o, say, _ = pct_of(d, bill, "s2")
    beats = [
        B("%s buys %d %s at %d rupees each, gets %d per cent off the bill, and pays with a %d rupee note." % (name, cnt, what, c, d, note_),
          W("q", "₹%d. %d %s at ₹%d each. %d%% off the bill." % (note_, cnt, one + "s", c, d), "given", True)),
        B("First the bill: %d times %d is %d rupees." % (cnt, c, bill), W("s1", "%d × %d = %d" % (cnt, c, bill))),
        B("The %d per cent comes off which amount?" % d,
          ask=ASK(["the whole bill, %s" % rs(bill), "one %s, ₹%d" % (one, c), "the ₹%d note" % note_], 0,
                  "The shop gives %d per cent off the whole bill." % d, rot=k)),
        B(say, *o),
        B("So %s pays %d minus %d, which is %d rupees." % (he, bill, disc, paid), W("s3", "%d − %d = %d" % (bill, disc, paid))),
        B("The change is the note take away what is paid: %d minus %d is %d." % (note_, paid, ch), W("s4", "%d − %d = %d" % (note_, paid, ch), "answer")),
        B("Check: what %s pays and the change make the note." % he, W("c1", "%d + %d = %d" % (paid, ch, note_))),
        B("So %s gets %d rupees back. Take the discount off the bill first, then find the change." % (name, ch)),
    ]
    note = "Yes! The bill is ₹%d, %d%% off leaves ₹%d, and %d − %d = ₹%d." % (bill, d, paid, note_, paid, ch)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("bill", cnt, c, d, note_))


# ── 5. A per cent of a per cent ──────────────────────────────────────────────

GROUPS = [("girls", "play kabaddi", "class"), ("boys", "come by bus", "school"), ("girls", "are in the choir", "school"),
          ("boys", "play chess", "class"), ("children", "learn dance", "camp")]


def m_pop(rng, k):
    tpl = "ab"[k % 2]
    S = rng.choice(range(2, 13)) * 100 if tpl == "a" else rng.choice(range(4, 31)) * 10
    a = rng.choice([20, 25, 30, 40, 50, 60, 70, 80])
    b = rng.choice([10, 20, 25, 30, 40, 50])
    G = F(a * S, 100)
    K = F(b, 100) * G
    retry_unless(whole(G) and whole(K) and int(G) % 10 == 0 and b != a)
    G, K = int(G), int(K)
    need(K * 10000 == S * a * b, "per cent of a per cent two ways")
    grp, act, place = rng.choice(GROUPS)
    if grp == "children":
        grp, place = "girls", "class"
    q = "There are %d children in a %s. %d%% of them are %s, and %d%% of the %s %s. How many %s %s?" % (S, place, a, grp, b, grp, act, grp, act)
    ans = "%d" % K
    slip_whole = F(b * S, 100)
    retry_unless(whole(slip_whole))
    wrong = [
        (n(slip_whole), "This takes %d%% of all %d children. It is %d%% of the %s only." % (b, S, b, grp), "%d × %d ÷ 100" % (S, b)),
        ("%d" % G, "This is all the %s. Only %d%% of them %s." % (grp, b, act), "%d × %d ÷ 100" % (S, a)),
        ("%d" % (G - K), "This is the %s who do not. The question asks for the ones who do." % grp, "%d − %d × %d ÷ 100" % (G, G, b)),
        (n(F((a - b) * S, 100)) if a > b else n(F((a + b) * S, 100)),
         "This takes away the per cents first." if a > b else "This adds the two per cents.",
         "(%d − %d) × %d ÷ 100" % (a, b, S) if a > b else "(%d + %d) × %d ÷ 100" % (a, b, S)),
    ]
    hints = [
        "Two steps: first find how many %s there are, then take the second per cent of them." % grp,
        "The %d%% is of the %s, not of all %d children." % (b, grp, S),
        "A similar one: 300 children, 40% are girls, 50% of the girls sing. Girls: 120; half of 120 is 60.",
    ]
    steps = [
        "%s: %d%% of %d is %d." % (grp.capitalize(), a, S, G),
        "%s who %s: %d%% of %d is %d." % (grp.capitalize(), act, b, G, K),
        "So %d %s %s." % (K, grp, act),
    ]
    o1, say1, _ = pct_of(a, S, "s1")
    o2, say2, _ = pct_of(b, G, "s2")
    beats = [
        B("%d children; %d per cent are %s, and %d per cent of the %s %s." % (S, a, grp, b, grp, act),
          W("q", "%d children, %d%% %s, %d%% of them %s" % (S, a, grp, b, act), "given", True)),
        B("First the %s. " % grp + say1, *o1),
        B("The %d per cent: of which number?" % b,
          ask=ASK(["of the %d %s" % (G, grp), "of all %d children" % S, "of %d" % a], 0,
                  "The story says %d per cent of the %s, so it is a per cent of %d." % (b, grp, G), rot=k)),
        B(say2, *o2),
        B("So %d %s %s." % (K, grp, act), W("ans", "%s who %s = %d" % (grp.capitalize(), act, K), "answer", True), MARK("ans", "%d" % K)),
        B("Check: %d and the %d who do not make all %d %s." % (K, G - K, G, grp), W("c1", "%d + %d = %d" % (K, G - K, G))),
        B("So with a per cent of a per cent, find the first group, then take the second per cent of that group."),
    ]
    note = "Yes! %d%% of %d is %d %s, and %d%% of %d is %d." % (a, S, G, grp, b, G, K)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("pop", S, a, b, grp, act))


def h_pop_pct(rng, k):
    tpl = "ab"[k % 2]
    a = rng.choice([20, 30, 40, 50, 60, 70, 80])
    b = rng.choice([10, 20, 25, 30, 40, 50, 60])
    ans_v = F(a * b, 100)
    retry_unless(whole(ans_v) and a != b and a - b > 0 and b != ans_v and a != ans_v and a - b != ans_v)
    grp, act, place = rng.choice(GROUPS)
    if grp == "children":
        grp, place = "girls", "class"
    if tpl == "a":
        q = "In a %s, %d%% of the children are %s, and %d%% of the %s %s. What per cent of all the children are %s who %s?" % (
            place, a, grp, b, grp, act, grp, act)
    else:
        q = "%d%% of the children in a %s are %s. Of these %s, %d%% %s. What per cent of all the children in the %s are %s who %s?" % (
            a, place, grp, grp, b, act, place, grp, act)
    ans = pc(ans_v)
    wrong = [
        (pc(b), "This is the per cent of the %s, not of all the children." % grp, "%d" % b),
        (pc(a - b), "This takes one per cent away from the other. The %d%% is a part of the %d%%, so take a per cent of it." % (b, a), "%d − %d" % (a, b)),
        (pc(a), "This is the per cent who are %s. Only %d%% of them are counted." % (grp, b), "%d" % a),
    ]
    hints = [
        "No number of children is given, so pick an easy one: say there are 100 children.",
        "Out of 100 children, %d are %s. Now find %d%% of those %d." % (a, grp, b, a),
        "A similar one: 60% are boys and 50% of the boys cycle. Of 100 children, 60 are boys and 30 cycle: 30%.",
    ]
    steps = [
        "Say there are 100 children: %d%% of 100 is %d %s." % (a, a, grp),
        "%d%% of %d is %s." % (b, a, n(ans_v)),
        "%s out of 100 is %s." % (n(ans_v), ans),
        "So %s of all the children are %s who %s." % (ans, grp, act),
    ]
    beats = [
        B("%d per cent are %s, and %d per cent of the %s %s. What per cent of everyone is that?" % (a, grp, b, grp, act),
          W("q", "%d%% %s, %d%% of them %s" % (a, grp, b, act), "given", True),
          W("q2", "Per cent of all the children = ?", label=True)),
        B("No number is given, so we choose an easy one. Say there are 100 children.", W("l1", "Say 100 children", label=True)),
        B("%d per cent of 100 is %d %s." % (a, a, grp), W("s1", "%d%% of 100 = %d" % (a, a))),
        B("Now the %d per cent. It is %d per cent of which number?" % (b, b),
          ask=ASK(["of the %d %s" % (a, grp), "of all 100 children" , "of %d" % b], 0,
                  "The story says %d per cent of the %s, so it is a per cent of %d." % (b, grp, a), rot=k)),
        B("%d per cent of %d is %s." % (b, a, n(ans_v)), W("s2", "%d%% of %d = %s" % (b, a, n(ans_v)))),
        B("That is %s children out of every 100, so %s per cent." % (n(ans_v), n(ans_v)),
          W("ans", "Per cent of all = %s" % ans, "answer", True), MARK("ans", ans)),
        B("Check: %s per cent of 100 children is %s children, the same as we found." % (n(ans_v), n(ans_v)),
          W("c1", "%s of 100 = %s" % (pc(ans_v), n(ans_v)))),
        B("So a per cent of a per cent is smaller than both: choose 100 to see it."),
    ]
    note = "Yes! Of 100 children, %d are %s and %d%% of %d is %s, so %s." % (a, grp, b, a, n(ans_v), ans)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("poppct", a, b, grp))


# ── 6. Pass marks ────────────────────────────────────────────────────────────

SUBJECTS = ["science", "maths", "English", "Hindi", "social studies", "computer"]


def m_pass(rng, k):
    tpl = "ab"[k % 2]
    M = rng.choice([50, 80, 120, 150, 200, 250, 300, 400, 500])
    p = rng.choice([25, 30, 40, 50, 60])
    pm = F(M * p, 100)
    retry_unless(whole(pm))
    pm = int(pm)
    s = rng.choice(range(max(5, pm - 30), pm))
    retry_unless(s < pm and pm - s >= 3)
    need_ = pm - s
    need(need_ + s == M * p // 100, "need two ways")
    name, he, his, him = person(rng)
    subj = rng.choice(SUBJECTS)
    if tpl == "a":
        q = "A %s test has %d marks. To pass, a child must score %d%% of the marks. %s scores %d. How many more marks did %s need to pass?" % (subj, M, p, name, s, he)
    else:
        q = "The pass mark in a %s exam is %d%% of %d marks. %s got %d marks. By how many marks did %s miss the pass mark?" % (subj, p, M, name, s, he)
    ans = "%d marks" % need_
    o1, say1, _ = pct_of(p, M, "s1")
    wrong = [
        ("%d marks" % pm, "This is the pass mark itself. Take away the marks %s already has." % name, "%d × %d ÷ 100" % (M, p)),
        ("%d marks" % (M - s), "This is how far %s is from full marks, not from the pass mark." % name, "%d − %d" % (M, s)),
        ("%d marks" % (p - s) if p > s else "%d marks" % (pm + s), "This takes the marks from the per cent, as if the test had 100 marks." if p > s else "This adds the marks to the pass mark.",
         "%d − %d" % (p, s) if p > s else "%d + %d" % (pm, s)),
    ]
    retry_unless(M != 100)
    hints = [
        "First work out the pass mark in marks, then compare it with %s's score." % name,
        "The pass mark is %d%% of %d marks." % (p, M),
        "A similar one: a 60-mark test with a pass mark of 40% needs 24 marks. A score of 17 is 7 short.",
    ]
    steps = [
        "Pass mark: %d%% of %d is %d." % (p, M, pm),
        "Marks short = %d − %d = %d." % (pm, s, need_),
        "So %s needed %s more." % (name, ans),
    ]
    beats = [
        B("A test of %d marks; the pass mark is %d per cent. %s scores %d. How many more marks were needed?" % (M, p, name, s),
          W("q", "Test of %d marks, pass at %d%%, %s scores %d" % (M, p, name, s), "given", True), W("q2", "More marks needed = ?", label=True)),
        B("First the pass mark in marks. Which sum gives it?",
          ask=ASK(["%d%% of %d" % (p, M), "%d%% of %d" % (p, s), "%d − %d" % (M, p)], 0,
                  "The pass mark is a per cent of the whole test, %d marks." % M, rot=k)),
        B(say1, *o1, NOTE("s1", "= %d" % pm, "pass mark")),
        B("%s has %d. The pass mark is %d." % (name, s, pm), W("l1", "Pass mark %d, score %d" % (pm, s), label=True)),
        B("%d minus %d is %d marks." % (pm, s, need_), W("s2", "%d − %d = %d" % (pm, s, need_), "answer")),
        B("Check: %d plus %d is %d, the pass mark." % (s, need_, pm), W("c1", "%d + %d = %d" % (s, need_, pm))),
        B("So %s needed %d more marks. Turn the per cent into marks first." % (name, need_)),
    ]
    note = "Yes! The pass mark is %d%% of %d = %d, and %d − %d = %d." % (p, M, pm, pm, s, need_)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("pass", M, p, s))


def h_max_marks(rng, k):
    tpl = "ab"[k % 2]
    p = rng.choice([25, 30, 35, 40, 45, 50, 60])
    T = rng.choice(range(2, 21)) * 50
    pm = F(p * T, 100)
    retry_unless(whole(pm))
    pm = int(pm)
    f = rng.choice(range(5, 41))
    s = pm - f
    retry_unless(s > 20)
    need(F(s + f, p) * 100 == T, "maximum marks two ways")
    name, he, his, him = person(rng)
    if tpl == "a":
        q = "To pass an exam, a child needs %d%% of the total marks. %s scored %d marks and was %d marks short of passing. What are the total marks?" % (p, name, s, f)
    else:
        q = "%s got %d marks in a test and missed the pass mark by %d marks. The pass mark is %d%% of the total. What is the total number of marks?" % (name, s, f, p)
    ans = "%d" % T
    slip_s = F(s * 100, p)
    slip_minus = F((s - f) * 100, p)
    retry_unless(short(slip_s, 1) and short(slip_minus, 1))
    wrong = [
        (n(slip_s), "This treats %s's %d marks as the %d%%. The pass mark is %d more than that." % (name, s, p, f), "%d ÷ %d × 100" % (s, p)),
        (n(slip_minus), "This takes the %d marks away. %s fell short, so the pass mark is %d + %d." % (f, name, s, f), "(%d − %d) ÷ %d × 100" % (s, f, p)),
        ("%d" % pm, "This is the pass mark. It is only %d%% of the total." % p, "%d + %d" % (s, f)),
    ]
    u = F(pm, p)
    hints = [
        "Being %d marks short means the pass mark is %d marks more than %s's score." % (f, f, name),
        "The pass mark is %d%% of the total. Find 1%%, then 100%%." % p,
        "A similar one: pass at 40%, scored 70, short by 10. The pass mark 80 is 40%, so 1% is 2 and the total is 200.",
    ]
    steps = [
        "Pass mark = %d + %d = %d." % (s, f, pm),
        "%d%% of the total = %d, so 1%% = %d ÷ %d = %s." % (p, pm, pm, p, n(u)),
        "Total = 100 × %s = %d." % (n(u), T),
        "So the total is %d marks." % T,
    ]
    beats = [
        B("%s scored %d and was %d marks short. The pass mark is %d per cent of the total. What is the total?" % (name, s, f, p),
          W("q", "Scored %d, short by %d, pass mark = %d%%" % (s, f, p), "given", True), W("q2", "Total marks = ?", label=True)),
        B("%d marks short: what is the pass mark?" % f,
          ask=ASK(["%d + %d" % (s, f), "%d − %d" % (s, f), "%d" % s], 0, "%s needed %d more marks to reach it, so add them on." % (name, f), rot=k)),
        B("%d plus %d is %d. That is the pass mark." % (s, f, pm), W("s1", "%d + %d = %d" % (s, f, pm))),
        B("The pass mark is %d per cent of the total, and the total is 100 per cent." % p,
          W("l1", "%d%% of the total = %d" % (p, pm), label=True), W("l2", "Total = 100%", label=True)),
        B("1 per cent is %d divided by %d, which is %s." % (pm, p, n(u)), W("s2", "%d ÷ %d = %s" % (pm, p, n(u)))),
        B("100 per cent is 100 times %s, which is %d." % (n(u), T), W("s3", "100 × %s = %d" % (n(u), T))),
        B("So the total is %d marks." % T, W("ans", "Total marks = %d" % T, "answer", True), MARK("ans", "%d" % T)),
        B("Check: %d per cent of %d is %d, the pass mark." % (p, T, pm), W("c1", "%d%% of %d = %d" % (p, T, pm))),
        B("So when someone is some marks short, add them on to find the pass mark first."),
    ]
    note = "Yes! The pass mark is %d + %d = %d, which is %d%% of %d." % (s, f, pm, p, T)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("max", p, T, f))


# ── 7. Population change (Medium) ────────────────────────────────────────────

def m_village(rng, k):
    tpl = "ab"[k % 2]
    N = rng.choice(range(20, 121)) * 100
    p = rng.choice([10, 20, 25, 30]) if tpl == "a" else rng.choice([10, 20, 25])
    g = N * p // 100
    need(g * 100 == N * p, "growth whole")
    m = rng.choice(range(5, 60)) * 10
    if tpl == "a":
        mid = N + g
        final = mid - m
        q = "The population of a village is %d. In one year it grows by %d%%, and then %d people move away to the city. What is the population now?" % (N, p, m)
        wrong = [
            ("%d" % mid, "This forgets the %d people who moved away." % m, "%d + %d × %d ÷ 100" % (N, N, p)),
            ("%d" % (N - g - m), "This makes the population go down by %d%%. It grows." % p, "%d − %d × %d ÷ 100 − %d" % (N, N, p, m)),
            ("%d" % (N - m + (N - m) * p // 100) if (N - m) * p % 100 == 0 else "%d" % (N + p - m),
             "This takes the people away first and then grows the smaller number. The %d%% was of %d." % (p, N) if (N - m) * p % 100 == 0 else "This adds %d people instead of %d%%." % (p, p),
             "%d − %d + (%d − %d) × %d ÷ 100" % (N, m, N, m, p) if (N - m) * p % 100 == 0 else "%d + %d − %d" % (N, p, m)),
        ]
    else:
        mid = N - g
        final = mid + m
        q = "A town had %d people. During a dry year the population fell by %d%%. The next year %d people came to live there. What is the population now?" % (N, p, m)
        wrong = [
            ("%d" % mid, "This forgets the %d people who came." % m, "%d − %d × %d ÷ 100" % (N, N, p)),
            ("%d" % (N + g + m), "This makes the population grow by %d%%. It fell." % p, "%d + %d × %d ÷ 100 + %d" % (N, N, p, m)),
            ("%d" % (N - g - m), "This takes the %d people away. They came to live there, so add them." % m, "%d − %d × %d ÷ 100 − %d" % (N, N, p, m)),
        ]
    need(final == (N * (100 + p) // 100 - m if tpl == "a" else N * (100 - p) // 100 + m), "population two ways")
    ans = "%d" % final
    o1, say1, _ = pct_of(p, N, "s1")
    hints = [
        "Two changes, one after the other: first the per cent change, then the people who %s." % ("left" if tpl == "a" else "came"),
        "%d%% of %d is the change in the first year." % (p, N),
        "A similar one: 5000 people, up 10%, then 300 leave. 10% of 5000 is 500, so 5500, then 5200.",
    ]
    steps = [
        "%d%% of %d is %d." % (p, N, g),
        "After the change: %d %s %d = %d." % (N, "+" if tpl == "a" else "−", g, mid),
        "Then: %d %s %d = %d." % (mid, "−" if tpl == "a" else "+", m, final),
        "So the population is now %d." % final,
    ]
    beats = [
        B("%d people. The population %s by %d per cent, and then %d people %s." % (N, "grows" if tpl == "a" else "falls", p, m, "move away" if tpl == "a" else "come"),
          W("q", "%d people, %s %d%%, then %s %d" % (N, "up" if tpl == "a" else "down", p, "−" if tpl == "a" else "+", m), "given", True)),
        B("First the per cent change. " + say1, *o1),
        B("Does the population go up or down by %d?" % g,
          ask=ASK(["%s, to %d" % ("up" if tpl == "a" else "down", mid), "%s, to %d" % ("down" if tpl == "a" else "up", N - g if tpl == "a" else N + g), "it stays %d" % N], 0,
                  "The story says it %s." % ("grows" if tpl == "a" else "falls"), rot=k)),
        B("%d %s %d is %d." % (N, "plus" if tpl == "a" else "minus", g, mid), W("s2", "%d %s %d = %d" % (N, "+" if tpl == "a" else "−", g, mid))),
        B("Then %d people %s: %d %s %d is %d." % (m, "leave" if tpl == "a" else "arrive", mid, "minus" if tpl == "a" else "plus", m, final),
          W("s3", "%d %s %d = %d" % (mid, "−" if tpl == "a" else "+", m, final), "answer")),
        B("Check: %d %s %d is %d, and %d %s %d is back to %d." % (final, "plus" if tpl == "a" else "minus", m, mid, mid, "minus" if tpl == "a" else "plus", g, N),
          W("c1", "%d %s %d %s %d = %d" % (final, "+" if tpl == "a" else "−", m, "−" if tpl == "a" else "+", g, N))),
        B("So the population is now %d. Do the changes in the order the story tells them." % final),
    ]
    note = "Yes! %d%% of %d is %d, so %d, and then %d." % (p, N, g, mid, final)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("vil", N, p, m, tpl))


# ── 8. The price before a rise or a discount (Hard) ──────────────────────────

def h_before(rng, k):
    tpl = "ab"[k % 2]
    p = rng.choice([10, 20, 25, 40, 50]) if tpl == "a" else rng.choice([10, 20, 25, 30, 40])
    piece = next(x for x in (50, 25, 20, 10) if p % x == 0)
    n_ = 100 // piece
    tot = 100 + p if tpl == "a" else 100 - p
    m = tot // piece
    need(m * piece == tot and 1 < m <= 12 and 2 <= n_ <= 12, "pieces")
    u = rng.choice(range(2, 121)) * (10 if n_ >= 5 else 20)
    O = n_ * u
    N = m * u
    retry_unless(200 <= O <= 8000)
    need(N * 100 == O * tot and F(N * 100, tot) == O, "before two ways")
    thing = rng.choice(ITEMS)
    if tpl == "a":
        name, he, his, him = person(rng)
        q = "A shopkeeper sells a %s for %s and makes a profit of %d%% on what it cost %s. What was the cost price?" % (thing, rs(N), p, "her" if he == "she" else "him")
        slip1 = F(N * (100 - p), 100)
        wrong = [
            (rs(slip1), "This takes %d%% of the selling price off. The profit is %d%% of the cost price, which is smaller." % (p, p), "%d − %d × %d ÷ 100" % (N, N, p)),
            (rs(F(N * 100, p)), "This treats %s as the %d%%. The selling price is the cost and the profit together: %d%%." % (rs(N), p, tot), "%d ÷ %d × 100" % (N, p)),
            (rs(F(N * (100 + p), 100)), "This adds another %d%%. Go back from the selling price, not forward." % p, "%d + %d × %d ÷ 100" % (N, N, p)),
            (rs(u), "This is one piece of %d%%, not the whole cost price." % piece, "%d ÷ %d" % (N, m)),
        ]
        base, other, tail = "Cost price", "selling price", "the cost price"
        given = "Sold for %s, profit %d%%" % (rs(N), p)
        sign, word = "+", "plus"
    else:
        q = "In a sale a %s has %d%% taken off its price. It now costs %s. What was its price before the sale?" % (thing, p, rs(N))
        slip1 = F(N * (100 + p), 100)
        wrong = [
            (rs(slip1), "This adds %d%% of the sale price. The %d%% was of the old price, which is bigger." % (p, p), "%d + %d × %d ÷ 100" % (N, N, p)),
            (rs(F(N * 100, p)), "This treats %s as the %d%%. It is what is left after the discount: %d%%." % (rs(N), p, tot), "%d ÷ %d × 100" % (N, p)),
            (rs(F(N * (100 - p), 100)), "This takes another %d%% off. Go back from the sale price, not forward." % p, "%d − %d × %d ÷ 100" % (N, N, p)),
            (rs(u), "This is one piece of %d%%, not the whole old price." % piece, "%d ÷ %d" % (N, m)),
        ]
        base, other, tail = "Old price", "sale price", "the price before the sale"
        given = "After %d%% off, price = %s" % (p, rs(N))
        sign, word = "−", "minus"
    for calc_v in (slip1, F(N * 100, p)):
        retry_unless(short(calc_v))
    ans = rs(O)
    hints = [
        "Call %s 100%%. Then %s is %d%% of it, not 100%%." % (tail, rs(N), tot),
        "%d%% is %d pieces of %d%%. Find one piece from %s, then take %d pieces." % (tot, m, piece, rs(N), n_),
        "A similar one: after a 20% rise a price is ₹360. That is 120% = 6 pieces of 20%, so one piece is ₹60 and the old price is 5 × 60 = ₹300.",
    ]
    steps = [
        "%s = 100%%, so the %s = 100%% %s %d%% = %d%%." % (base, other, sign, p, tot),
        "%d%% = %d × %d%%, so one piece = %d ÷ %d = ₹%d." % (tot, m, piece, N, m, u),
        "100%% = %d × %d%%, so %s = %d × %d = ₹%d." % (n_, piece, base.lower(), n_, u, O),
        "So %s was %s." % (tail, ans),
    ]
    beats = [
        B(("The %s is sold for %d rupees at a profit of %d per cent. What did it cost?" if tpl == "a" else "After %d per cent off, the %s costs %d rupees. What was it before?")
          % ((thing, N, p) if tpl == "a" else (p, thing, N)),
          W("q", given, "given", True), W("q2", "%s = ?" % base, label=True)),
        B("%s is our whole, 100 per cent." % tail.capitalize(), W("l1", "%s = 100%%" % base, label=True)),
        B("So what per cent of it is %d rupees?" % N,
          ask=ASK(["%d%%" % tot, "%d%%" % p, "100%"], 0,
                  ("The profit is added on: 100 plus %d." if tpl == "a" else "The discount is taken off: 100 minus %d.") % p, rot=k)),
        B("100 %s %d is %d per cent." % (word, p, tot), W("s1", "100%% %s %d%% = %d%%" % (sign, p, tot))),
        B("Cut 100 per cent into pieces of %d per cent. Then %d per cent is %d pieces, and 100 per cent is %d pieces." % (piece, tot, m, n_),
          W("l2", "%d%% = %d × %d%%" % (tot, m, piece)), W("l3", "100%% = %d × %d%%" % (n_, piece))),
        B("%d pieces make %d rupees, so one piece is %d divided by %d, which is %d." % (m, N, N, m, u), W("s2", "%d ÷ %d = %d" % (N, m, u))),
        B("The whole is %d pieces: %d times %d is %d." % (n_, n_, u, O), W("s3", "%d × %d = %d" % (n_, u, O))),
        B("So %s was %d rupees." % (tail, O), W("ans", "%s = %s" % (base, ans), "answer", True), MARK("ans", ans)),
        B("Check: %d per cent of %d is %d, and %d %s %d is %d." % (p, O, abs(N - O), O, word, abs(N - O), N),
          W("c1", "%d%% of %d = %d" % (p, O, abs(N - O))), W("c2", "%d %s %d = %d" % (O, sign, abs(N - O), N))),
        B("So to go back, never take the per cent of the new price. Find what per cent the new price is, then one piece, then the whole."),
    ]
    note = "Yes! %s is %d%% of %s: %d pieces of ₹%d, so 100%% is %d × %d = ₹%d." % (rs(N), tot, tail, m, u, n_, u, O)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("before", p, u, tpl))


# ── 9. A rise, then a cut (Hard) ─────────────────────────────────────────────

def h_successive(rng, k):
    tpl = "ab"[k % 2]
    P = rng.choice(range(5, 61)) * 100
    a = rng.choice([10, 20, 30, 40, 50])
    b = rng.choice([10, 20, 25, 30])
    up = P * a // 100
    P1 = P + up
    retry_unless(P1 % 10 == 0 and (P1 * b) % 100 == 0)
    cut = P1 * b // 100
    Fp = P1 - cut
    need(Fp * 10000 == P * (100 + a) * (100 - b), "successive two ways")
    net = a - b
    retry_unless(net != 0 and (P * abs(net)) % 100 == 0)
    thing = rng.choice(ITEMS)
    if tpl == "a":
        q = "A shopkeeper marks a %s %d%% above its cost price of %s. In a sale he gives %d%% off the marked price. What is the sale price?" % (thing, a, rs(P), b)
        w1, w2 = "marked price", "sale price"
    else:
        q = "The price of a %s was %s. It was raised by %d%%, and later the new price was cut by %d%%. What is the final price?" % (thing, rs(P), a, b)
        w1, w2 = "new price", "final price"
    ans = rs(Fp)
    wrong = [
        (rs(P + P * net // 100), "This joins the two per cents into one change of %d − %d. The %d%% cut is of the bigger price, so it is not." % (a, b, b),
         "%d + (%d − %d) × %d ÷ 100" % (P, a, b, P)),
        (rs(P1), "This is the %s before the cut. %d%% still comes off." % (w1, b), "%d + %d × %d ÷ 100" % (P, P, a)),
        (rs(P - P * b // 100), "This takes %d%% off the first price and forgets the %d%% rise." % (b, a), "%d − %d × %d ÷ 100" % (P, P, b)),
        (rs(cut), "This is the amount taken off in the sale, not the price.", "%d × %d ÷ 100" % (P1, b)),
    ]
    retry_unless((P * b) % 100 == 0)
    hints = [
        "Two changes, one after the other. The second per cent is of the price after the first change.",
        "First find the %s: %s + %d%% of it. Then take %d%% of that new price off." % (w1, rs(P), a, b),
        "A similar one: ₹500 raised by 20% is ₹600; 10% off ₹600 is ₹60, so ₹540, not ₹550.",
    ]
    steps = [
        "Rise: %d%% of %d is ₹%d, so the %s = %d + %d = ₹%d." % (a, P, up, w1, P, up, P1),
        "Cut: %d%% of %d is ₹%d." % (b, P1, cut),
        "%s = %d − %d = ₹%d." % (w2.capitalize(), P1, cut, Fp),
        "So the %s is %s." % (w2, ans),
    ]
    o1, say1, _ = pct_of(a, P, "s1")
    o2, say2, _ = pct_of(b, P1, "s3")
    beats = [
        B("%d rupees, up %d per cent, then %d per cent off the new price. What is the %s?" % (P, a, b, w2),
          W("q", "Price %s. Up %d%%. Then %d%% off the new price." % (rs(P), a, b), "given", True)),
        B("First the rise. " + say1, *o1),
        B("%d plus %d is %d rupees, the %s." % (P, up, P1, w1), W("s2", "%d + %d = %d" % (P, up, P1))),
        B("Now the %d per cent cut. It is %d per cent of which price?" % (b, b),
          ask=ASK(["of %d, the %s" % (P1, w1), "of %d, the first price" % P, "of %d, the rise" % up], 0,
                  "The cut is taken from the price just before it, %d." % P1, rot=k)),
        B(say2, *o2),
        B("%d minus %d is %d rupees." % (P1, cut, Fp), W("s4", "%d − %d = %d" % (P1, cut, Fp), "answer")),
        B("Check: %d and the %d cut make %d again." % (Fp, cut, P1), W("c1", "%d + %d = %d" % (Fp, cut, P1))),
        B("So %d per cent up and %d per cent off is not one change found by taking one from the other: each per cent belongs to the price just before it." % (a, b)),
    ]
    note = "Yes! The %s is ₹%d, %d%% of it is ₹%d, and %d − %d = ₹%d." % (w1, P1, b, cut, P1, cut, Fp)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("succ", P, a, b, tpl))


# ── 10. By what per cent more, or less (Hard) ────────────────────────────────

PAIRS = [(4, 5), (5, 8), (2, 5), (16, 25), (3, 5), (3, 4), (5, 6), (7, 10), (9, 10), (3, 10)]


def h_more_less(rng, k):
    tpl = "ab"[k % 2]
    x, y = rng.choice(PAIRS)
    m = rng.choice([20, 25, 40, 50, 60, 80, 100, 120, 150, 200])
    A, Bv = x * m, y * m
    retry_unless(Bv <= 10000)
    D = Bv - A
    if tpl == "a":
        base, other = Bv, A
    else:
        base, other = A, Bv
    ansv = F(D * 100, base)
    slip = F(D * 100, other)
    retry_unless(whole(ansv) and short(slip, 1) and ansv != slip and ansv != 100)
    need(F(D, base) * 100 == ansv and (1 - F(A, Bv) if tpl == "a" else F(Bv, A) - 1) * 100 == ansv, "per cent two ways")
    (na, _, _, _), (nb, _, _, _) = person(rng), person(rng)
    retry_unless(na != nb)
    what = rng.choice(["saves", "earns from a stall", "collects for charity", "has in a piggy bank"])
    if tpl == "a":
        q = "%s %s ₹%d and %s %s ₹%d. By what per cent is %s's amount less than %s's?" % (na, what, A, nb, what, Bv, na, nb)
        ratio = F(A * 100, Bv)
        wrong = [
            (pc(slip), "This compares the gap with %s's ₹%d. Less than %s's means compare with %s's ₹%d." % (na, A, nb, nb, Bv), "(%d − %d) ÷ %d × 100" % (Bv, A, A)),
            (pc(D), "This is the gap in rupees, not a per cent.", "%d − %d" % (Bv, A)),
            (pc(ratio), "This is %s's amount as a per cent of %s's. The gap is what is missing from 100%%." % (na, nb), "%d ÷ %d × 100" % (A, Bv)),
        ]
        label = "%s's is less by ? %%" % na
    else:
        q = "%s %s ₹%d and %s %s ₹%d. By what per cent is %s's amount more than %s's?" % (na, what, A, nb, what, Bv, nb, na)
        ratio = F(Bv * 100, A)
        wrong = [
            (pc(slip), "This compares the gap with %s's ₹%d. More than %s's means compare with %s's ₹%d." % (nb, Bv, na, na, A), "(%d − %d) ÷ %d × 100" % (Bv, A, Bv)),
            (pc(D), "This is the gap in rupees, not a per cent.", "%d − %d" % (Bv, A)),
            (pc(ratio), "This is %s's amount as a per cent of %s's. The gap is only the part above 100%%." % (nb, na), "%d ÷ %d × 100" % (Bv, A)),
        ]
        label = "%s's is more by ? %%" % nb
    retry_unless(short(ratio, 1))
    ans = pc(ansv)
    hints = [
        "Find the gap in rupees. Then ask: more or less than whose amount? That amount is the 100%.",
        "Compare the gap with %s." % (("%s's ₹%d" % (nb, Bv)) if tpl == "a" else ("%s's ₹%d" % (na, A))),
        "A similar one: ₹60 and ₹90. The gap is ₹30. Compared with ₹60 that is half, so ₹90 is 50% more than ₹60.",
    ]
    steps = [
        "Gap = %d − %d = ₹%d." % (Bv, A, D),
        "Compare with ₹%d: %d ÷ %d × 100 = %s." % (base, D, base, n(ansv)),
        "So %s's amount is %s %s." % (na if tpl == "a" else nb, ans, "less" if tpl == "a" else "more"),
    ]
    beats = [
        B("%s has %d rupees and %s has %d rupees. %s" % (na, A, nb, Bv, "By what per cent is the first less than the second?" if tpl == "a" else "By what per cent is the second more than the first?"),
          W("q", "%s ₹%d, %s ₹%d" % (na, A, nb, Bv), "given", True), W("q2", label, label=True)),
        B("First the gap: %d minus %d is %d rupees." % (Bv, A, D), W("s1", "%d − %d = %d" % (Bv, A, D))),
        B("Now, the gap is a per cent of whose amount?",
          ask=ASK(["%s's, ₹%d" % (nb if tpl == "a" else na, base), "%s's, ₹%d" % (na if tpl == "a" else nb, other), "the gap's, ₹%d" % D], 0,
                  "%s than someone's amount means we compare with that amount." % ("Less" if tpl == "a" else "More"), rot=k)),
        B("So compare %d with %d, out of 100: %d divided by %d, times 100, is %s." % (D, base, D, base, n(ansv)),
          W("s2", "%d ÷ %d × 100 = %s" % (D, base, n(ansv)))),
        B("That is %s per cent." % n(ansv), W("ans", "%s by %s" % ("Less" if tpl == "a" else "More", ans), "answer", True), MARK("ans", ans)),
        B("Check: %s per cent of %d is %d lots of %s, which is %d, the gap." % (n(ansv), base, int(ansv), n(F(base, 100)), D),
          W("c1", "%s of %d = %d × %s = %d" % (ans, base, int(ansv), n(F(base, 100)), D))),
        B("So less than and more than use different amounts as the 100 per cent, and give different answers."),
    ]
    note = "Yes! The gap is ₹%d, and %d ÷ %d × 100 = %s." % (D, D, base, n(ansv))
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("ml", x, y, m, tpl))


# (type id, difficulty, how many, function)
TYPES = [
    ("profit-or-discount-percent", "Medium", 4, m_change),
    ("spending-in-turn", "Medium", 3, m_spend),
    ("whole-from-a-part", "Medium", 3, m_whole),
    ("bill-with-discount", "Medium", 3, m_bill),
    ("percent-of-a-percent", "Medium", 3, m_pop),
    ("pass-marks", "Medium", 2, m_pass),
    ("population-change", "Medium", 2, m_village),
    ("spending-three-steps", "Hard", 2, h_spend),
    ("price-before-a-change", "Hard", 3, h_before),
    ("rise-then-cut", "Hard", 3, h_successive),
    ("percent-of-a-percent-as-percent", "Hard", 2, h_pop_pct),
    ("total-marks-from-pass-mark", "Hard", 2, h_max_marks),
    ("percent-more-or-less", "Hard", 3, h_more_less),
]

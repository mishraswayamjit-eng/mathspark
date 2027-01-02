"""Grade 5 Profit & Loss: exam-level Medium and Hard questions, computed here.

Each type function draws clean numbers, computes the answer exactly, builds the wrong
choices from named slips, re-derives the answer a second way and asserts both agree.
See examlib.py for what is checked after. Modelled on the kinds of question the IPM
Grade 5 paper asks (profit or loss per cent, selling or cost price from a per cent,
dozens and rates, two articles, marked price and discount, successive sales, re-pricing),
never on their wording or numbers.
"""
from fractions import Fraction as F

from examlib import ASK, B, MARK, NOTE, W, cap, item, n, need, person, retry_unless, rs

NODE = "gr5_profitloss"

ITEMS = [("watch", 100), ("bicycle", 100), ("table fan", 100), ("school bag", 50), ("cricket bat", 50), ("mixer", 100),
         ("chair", 50), ("sewing machine", 100), ("radio", 50), ("wall clock", 50), ("toy train", 50), ("pressure cooker", 50),
         ("water cooler", 100), ("study table", 100)]


def a_an(word):
    return ("an " if word[0] in "aeiou" else "a ") + word


def pct(x):
    return "%s%%" % n(x)


def clean(x, places=2):
    """True when x is a whole number or ends within `places` decimal places."""
    return (F(x) * 10 ** places).denominator == 1


def pct_work(p, C, lid, what=None):
    """Board lines and words for p% of C, the way the served lessons do it. Returns (say, ops, value)."""
    x = F(C) * p / 100
    tail = (" That is the %s." % what) if what else ""
    if C % 100 == 0:
        k = C // 100
        # One line, "p% of C = k × p = x": the per cent as a share of the amount, which the
        # Living Maths boards read (the bar board's per cent bar, the ledger's note).
        ops = [W(lid + "a", "%s%% of %d = %d × %s = %s" % (n(p), C, k, n(p), n(x)))]
        say = "Per cent means out of every hundred, and %d is %d hundreds. So %s per cent of it is %d times %s, which is %s.%s" % (C, k, n(p), k, n(p), n(x), tail)
    elif p % 10 == 0 and C % 10 == 0:
        t = C // 10
        if p == 10:
            ops = [W(lid + "a", "10%% of %d = %d" % (C, t))]
            say = "10 per cent of %d is one tenth of it, which is %d.%s" % (C, t, tail)
        else:
            ops = [W(lid + "a", "10%% of %d = %d" % (C, t)), W(lid + "b", "%d%% of %d = %d × %d = %s" % (p, C, p // 10, t, n(x)))]
            say = "10 per cent of %d is one tenth of it, %d. So %d per cent is %d times %d, which is %s.%s" % (C, t, p, p // 10, t, n(x), tail)
    elif p in (25, 50) and C % 4 == 0:
        h = C // 2
        if p == 50:
            ops = [W(lid + "a", "50%% of %d = %d" % (C, h))]
            say = "50 per cent is one half. Half of %d is %d.%s" % (C, h, tail)
        else:
            ops = [W(lid + "a", "50%% of %d = %d" % (C, h)), W(lid + "b", "25%% of %d = %d ÷ 2 = %s" % (C, h, n(x)))]
            say = "25 per cent is one quarter. Half of %d is %d, and half of that is %s.%s" % (C, h, n(x), tail)
    else:
        ops = [W(lid + "a", "%s%% of %d = %s" % (n(p), C, n(x)))]
        say = "%s per cent of %d means %s out of every hundred of it, which is %s.%s" % (n(p), C, n(p), n(x), tail)
    return say, ops, x


def frac_words(x):
    """A simple fraction in words: 1/4 'one quarter', 3/10 '3 tenths'."""
    one = {2: "one half", 4: "one quarter", 5: "one fifth", 10: "one tenth", 20: "one twentieth"}
    many = {4: "quarters", 5: "fifths", 10: "tenths", 20: "twentieths"}
    x = F(x)
    if x.numerator == 1 and x.denominator in one:
        return one[x.denominator]
    need(x.denominator in many, "fraction words for %s" % x)
    return "%d %s" % (x.numerator, many[x.denominator])


def per_hundred(gap, C, lid):
    """Words and lines for 'gap out of C as a per cent' by the per-hundred route (C a multiple of 100)."""
    k = C // 100
    p = F(gap, k)
    ops = [W(lid + "a", "%d ÷ 100 = %d" % (C, k)), W(lid + "b", "%s ÷ %d = %s" % (n(gap), k, n(p)))]
    say = "Per cent means out of every 100, and %d is %d hundreds. Share %s over the %d hundreds: %s for each hundred." % (C, k, n(gap), k, n(p))
    return say, ops, p


# ── Medium ───────────────────────────────────────────────────────────────────

def m_pct_from_prices(rng, k):
    tpl = "ab"[k % 2]
    thing, _ = rng.choice(ITEMS)
    C = rng.choice(range(200, 2001, 100))
    p = rng.choice([5, 10, 15, 20, 25, 30, 40, 50] if tpl == "a" else [5, 10, 15, 20, 25, 30, 40])
    gap = F(C) * p / 100
    S = C + gap if tpl == "a" else C - gap
    retry_unless(gap.denominator == 1)
    gap, S = int(gap), int(S)
    need(F(abs(S - C) * 100, C) == p, "per cent two ways")
    word = "profit" if tpl == "a" else "loss"
    if tpl == "a":
        q = "A shopkeeper buys %s for ₹%d and sells it for ₹%d. What is his profit per cent?" % (a_an(thing), C, S)
    else:
        q = "%s worth ₹%d is sold for ₹%d. Find the loss per cent." % (cap(a_an(thing)), C, S)
    ans = pct(p)
    wrong = []
    on_sp = F(gap * 100, S)
    if clean(on_sp):
        wrong.append((pct(on_sp), "This compares the %s with the selling price. The per cent is always worked out on the cost price." % word))
    if gap != p:
        wrong.append((pct(gap), "This is the %s in rupees, not the %s per cent. Compare it with the cost price." % (word, word)))
    wrong.append((pct(F(S * 100, C)), "This is the selling price as a per cent of the cost price. Compare only the %s with the cost price." % word))
    hints = [
        "First find the %s in rupees. Then see how much that is for every 100 rupees of the cost price." % word,
        "The %s is the difference between ₹%d and ₹%d. Then share it over the hundreds in the cost price, ₹%d." % (word, C, S, C),
        "A similar one: bought for ₹300 and sold for ₹%d is a %s of ₹%d. Shared over 3 hundreds, that is %d for each hundred, so %d%%." % (
            330 if tpl == "a" else 270, word, 30, 10, 10),
    ]
    steps = [
        "%s = %d − %d = ₹%d." % (cap(word), max(C, S), min(C, S), gap),
        "The cost price has %d ÷ 100 = %d hundreds." % (C, C // 100),
        "%s per cent = %d ÷ %d = %s." % (cap(word), gap, C // 100, n(p)),
        "So the %s is %s." % (word, ans),
    ]
    sayh, opsh, got = per_hundred(gap, C, "h")
    need(got == p, "per hundred route")
    beats = [
        B("%s bought for %d rupees is sold for %d rupees. We want the %s as a per cent." % (cap(a_an(thing)), C, S, word),
          W("q", "Cost price ₹%d, sold for ₹%d" % (C, S), "given", True), W("q2", "%s = ? %%" % cap(word), label=True)),
        B("First the %s in rupees. %d minus %d is %d." % (word, max(C, S), min(C, S), gap),
          W("s1", "%d − %d = %d" % (max(C, S), min(C, S), gap)), NOTE("s1", "= %d" % gap, word)),
        B("%d rupees of %s. To make that a per cent, we compare it with which amount?" % (gap, word),
          ask=ASK(["the cost price, ₹%d" % C, "the selling price, ₹%d" % S, "the %s, ₹%d" % (word, gap)], 0,
                  "%s per cent is always worked out on the cost price, the money paid at the start. That is %d rupees." % (cap(word), C), rot=k)),
        B("Careful: it is the cost price, never the selling price. " + sayh, *opsh, MARK("q", "₹%d" % C, "box")),
        B("%s out of every 100. So the %s is %s per cent." % (n(p), word, n(p)),
          W("ans", "%s = %s" % (cap(word), ans), "answer", True), MARK("ans", ans)),
        B("Check: %s per cent of %d is %d times %s, which is %d. And %d %s %d is %d, the selling price." % (
            n(p), C, C // 100, n(p), gap, C, "plus" if tpl == "a" else "minus", gap, S),
          W("c1", "%s%% of %d = %d × %s = %d" % (n(p), C, C // 100, n(p), gap)),
          W("c2", "%d %s %d = %d" % (C, "+" if tpl == "a" else "−", gap, S))),
        B("So for a %s per cent: find the %s in rupees, then see how much that is for every 100 of the cost price." % (word, word)),
    ]
    return tpl, item(q=q, ans=ans, ans_note="Yes! A %s of ₹%d on a cost price of ₹%d is %s for every hundred." % (word, gap, C, n(p)),
                     wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("pct", C, p, tpl))


def m_sp_from_pct(rng, k):
    tpl = "ab"[k % 2]
    thing, step = rng.choice(ITEMS)
    C = rng.choice(range(step * 2, 3001, step))
    p = rng.choice([10, 15, 20, 25, 30, 40, 50] if tpl == "a" else [10, 15, 20, 25, 30, 40])
    gap = F(C) * p / 100
    retry_unless(gap.denominator == 1 and C >= 120)
    S = C + gap if tpl == "a" else C - gap
    need(S == F(C) * (100 + (p if tpl == "a" else -p)) / 100, "selling price two ways")
    word = "profit" if tpl == "a" else "loss"
    name, he, his, him = person(rng)
    if tpl == "a":
        q = "%s buys %s for ₹%d. %s wants to make a profit of %d%%. At what price should %s sell it?" % (name, a_an(thing), C, cap(he), p, he)
    else:
        q = "%s bought %s for ₹%d and later sold it at a loss of %d%%. For how much did %s sell it?" % (name, a_an(thing), C, p, he)
    ans = rs(S)
    wrong = [
        (rs(gap), ("This is only the profit. Add it to the cost price." if tpl == "a" else "This is only the loss. Take it away from the cost price.")),
        (rs(C - gap if tpl == "a" else C + gap), ("This takes the profit away. A profit is added to the cost price." if tpl == "a"
                                                  else "This adds the loss. A loss is taken away from the cost price.")),
        (rs(C + p if tpl == "a" else C - p), "This uses the per cent as if it were rupees. Work out that per cent of the cost price first."),
    ]
    hints = [
        "A %s per cent is worked out on the cost price. Find %d%% of ₹%d first." % (word, p, C),
        "%d%% of ₹%d is %d hundredths of it. Then %s the cost price." % (p, C, p, "add that to" if tpl == "a" else "take that away from"),
        "A similar one: a %s of 10%% on ₹300 is ₹30, so the selling price is ₹%d." % (word, 330 if tpl == "a" else 270),
    ]
    say1, ops1, got = pct_work(p, C, "p", word)
    need(got == gap, "percent route")
    op = "+" if tpl == "a" else "−"
    steps = [
        "%s = %d%% of %d = ₹%d." % (cap(word), p, C, gap),
        "Selling price = %d %s %d = ₹%s." % (C, op, gap, n(S)),
        "So it is sold for ₹%s." % n(S),
    ]
    beats = [
        B("The cost price is %d rupees. The %s is %d per cent. What is the selling price?" % (C, word, p),
          W("q", "Cost price ₹%d. %s %d%%." % (C, cap(word), p), "given", True), W("q2", "Selling price = ?", label=True)),
        B("The %s is %d per cent. But %d per cent of what?" % (word, p, p),
          ask=ASK(["of the cost price, ₹%d" % C, "of the selling price", "of the %s" % word], 0,
                  "%s is always measured against the money paid at the start. That is the cost price, %d rupees." % (cap(word), C), rot=k)),
        B(say1, *ops1, NOTE(ops1[-1]["id"], "= %d" % gap, word), MARK("q", "₹%d" % C, "box")),
        B("The %s is %d rupees. How do we get the selling price?" % (word, gap),
          ask=ASK(["%d %s %d" % (C, op, gap), "%d %s %d" % (C, "−" if tpl == "a" else "+", gap), "₹%d is the selling price" % gap], 0,
                  "A %s means selling for %s than was paid. So the %s is %s the cost price." % (
                      word, "more" if tpl == "a" else "less", word, "added on top of" if tpl == "a" else "taken away from"), rot=k + 1)),
        B("%d %s %d is %s. So the selling price is %s rupees." % (C, "plus" if tpl == "a" else "minus", gap, n(S), n(S)),
          W("s3", "%d %s %d = %s" % (C, op, gap, n(S))), W("ans", "Selling price = %s" % ans, "answer", True), MARK("ans", ans)),
        B("Check: the selling price, %s, is %d %s than the cost price, %d. That is the %d per cent %s." % (n(S), gap, "more" if tpl == "a" else "less", C, p, word)),
        B("So for a %s: find the per cent of the cost price, then %s." % (word, "add it on" if tpl == "a" else "take it away")),
    ]
    return tpl, item(q=q, ans=ans, ans_note="Yes! %d%% of ₹%d is ₹%d, and ₹%d %s ₹%d is ₹%s." % (p, C, gap, C, op, gap, n(S)),
                     wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("sp", C, p, tpl))


PIECES = {10: 10, 20: 5, 25: 4, 50: 2}


def m_cp_from_sp(rng, k):
    tpl = "ab"[k % 2]
    thing, _ = rng.choice(ITEMS)
    p = rng.choice([10, 20, 25, 50] if tpl == "a" else [10, 20, 25])
    cp_pieces = PIECES[p]
    sp_pieces = cp_pieces + 1 if tpl == "a" else cp_pieces - 1
    one = rng.choice(range(10, 401, 5))
    C = one * cp_pieces
    S = one * sp_pieces
    retry_unless(150 <= C <= 4000)
    need(F(S) * 100 / (100 + (p if tpl == "a" else -p)) == C, "cost price two ways")
    word = "profit" if tpl == "a" else "loss"
    if tpl == "a":
        q = "By selling %s for ₹%d, a shopkeeper makes a profit of %d%%. What did the %s cost him?" % (a_an(thing), S, p, thing)
    else:
        q = "%s is sold for ₹%d at a loss of %d%%. What was its cost price?" % (cap(a_an(thing)), S, p)
    ans = rs(C)
    wrong = []
    ps = F(S) * p / 100
    if ps.denominator == 1:
        wrong.append((rs(S - ps if tpl == "a" else S + ps), "This takes %d%% of the selling price. The per cent is of the cost price, which is not known yet." % p))
        wrong.append((rs(S + ps if tpl == "a" else S - ps), "This %s instead of %s, and on the selling price too." % (
            "adds the profit" if tpl == "a" else "takes the loss away", "taking it off" if tpl == "a" else "adding it back")))
    wrong.append((rs(S - p if tpl == "a" else S + p), "This uses the per cent as if it were rupees."))
    hints = [
        "Call the cost price 100%%. The selling price is then %d%%." % (100 + p if tpl == "a" else 100 - p),
        "Cut the cost price into %d equal pieces of %d%% each. The selling price, ₹%d, is %d of those pieces." % (cp_pieces, p, S, sp_pieces),
        "A similar one: sold for ₹330 at a profit of 10%%: 11 pieces make ₹330, so one piece is ₹30 and the cost price is 10 pieces, ₹300." if tpl == "a"
        else "A similar one: sold for ₹270 at a loss of 10%%: 9 pieces make ₹270, so one piece is ₹30 and the cost price is 10 pieces, ₹300.",
    ]
    hints = [h.replace("%%", "%") for h in hints]
    steps = [
        "Cost price = 100%% = %d pieces of %d%%; selling price = %d pieces." % (cp_pieces, p, sp_pieces),
        "One piece = %d ÷ %d = ₹%d." % (S, sp_pieces, one),
        "Cost price = %d × %d = ₹%d." % (cp_pieces, one, C),
        "So the cost price is ₹%d." % C,
    ]
    steps = [s.replace("%%", "%") for s in steps]
    beats = [
        B("%s is sold for %d rupees, and that gives a %s of %d per cent. We want the cost price." % (cap(a_an(thing)), S, word, p),
          W("q", "Sold for ₹%d. %s %d%%." % (S, cap(word), p), "given", True), W("q2", "Cost price = ?", label=True)),
        B("Call the cost price 100 per cent, and cut it into %d equal pieces of %d per cent. The %s is one piece, so the selling price is one piece %s." % (
            cp_pieces, p, word, "longer" if tpl == "a" else "shorter"),
          W("w", "%d × %d%% = 100%%" % (cp_pieces, p))),
        B("How many of these equal pieces make the selling price, %d rupees?" % S,
          ask=ASK(["%d pieces" % sp_pieces, "%d pieces" % cp_pieces, "1 piece"], 0,
                  "The cost price is %d pieces. The %s %s 1 piece of the same size. So the selling price is %d pieces." % (
                      cp_pieces, word, "adds" if tpl == "a" else "takes away", sp_pieces), rot=k)),
        B("Careful, this is the classic trap. %d per cent of %d is not the %s. The %s is %d per cent of the cost price, and %d is the selling price." % (p, S, word, word, p, S),
          MARK("q", "₹%d" % S, "box")),
        B("%d pieces are %d rupees. So one piece is %d divided by %d, which is %d rupees." % (sp_pieces, S, S, sp_pieces, one),
          W("s1", "%d ÷ %d = %d" % (S, sp_pieces, one)), NOTE("s1", "= %d" % one, "one piece: %d%%" % p)),
        B("The cost price is %d pieces. %d times %d is %d. So the cost price is %d rupees." % (cp_pieces, cp_pieces, one, C, C),
          W("s2", "%d × %d = %d" % (cp_pieces, one, C)), W("ans", "Cost price = %s" % ans, "answer", True), MARK("ans", ans)),
        B("Check: %d per cent of %d is %d, and %d %s %d is %d, the selling price. It works." % (p, C, one, C, "plus" if tpl == "a" else "minus", one, S),
          W("c1", "%d%% of %d = %d" % (p, C, one)), W("c2", "%d %s %d = %d" % (C, "+" if tpl == "a" else "−", one, S))),
        B("So when the selling price and the per cent are given, draw the cost price as 100 per cent, count the pieces, and find one piece."),
    ]
    return tpl, item(q=q, ans=ans, ans_note="Yes! ₹%d is %d pieces of ₹%d, and the cost price is %d pieces: ₹%d." % (S, sp_pieces, one, cp_pieces, C),
                     wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("cp", S, p, tpl))


DOZEN_GOODS = [("bananas", "banana"), ("eggs", "egg"), ("oranges", "orange"), ("pencils", "pencil"), ("erasers", "eraser"),
               ("notebooks", "notebook"), ("candles", "candle")]


def m_dozens(rng, k):
    tpl = "ab"[k % 2]
    goods, one_word = rng.choice(DOZEN_GOODS)
    name, he, his, him = person(rng)
    if tpl == "a":
        N = rng.choice([3, 4, 5, 6, 8, 10, 12, 15])
        x = rng.choice(range(24, 241, 6))
        y = rng.choice(range(2, 31))
        sp_doz = 12 * y
        retry_unless(sp_doz > x and (sp_doz - x) * 5 <= x * 4)
        cost, sales = N * x, N * 12 * y
        prof = sales - cost
        need(prof == N * (12 * y - x), "dozens profit two ways")
        q = "%s buys %d dozen %s at ₹%d per dozen and sells them at ₹%d each. What is %s total profit?" % (name, N, goods, x, y, his)
        ans = rs(prof)
        wrong = [(rs(12 * y - x), "This is the profit on one dozen only. %s bought %d dozen." % (cap(he), N)),
                 (rs(sales), "This is all the money taken in. Take away what the %s cost." % goods),
                 (rs(cost), "This is what the %s cost, not the profit." % goods)]
        ten = N * 10 * y - cost
        if ten > 0:
            wrong.insert(2, (rs(ten), "This counts 10 in a dozen. A dozen is 12."))
        hints = [
            "Work out the total cost and the total money taken in, then find the difference.",
            "The cost is %d × ₹%d. The number of %s is %d × 12, and each sells for ₹%d." % (N, x, goods, N, y),
            "A similar one: 2 dozen at ₹30 a dozen cost ₹60. Selling all 24 at ₹4 each brings ₹96, so the profit is ₹36.",
        ]
        steps = [
            "Cost = %d × %d = ₹%d." % (N, x, cost),
            "Number of %s = %d × 12 = %d; money taken in = %d × %d = ₹%d." % (goods, N, N * 12, N * 12, y, sales),
            "Profit = %d − %d = ₹%d." % (sales, cost, prof),
            "So the total profit is ₹%d." % prof,
        ]
        beats = [
            B("%s buys %d dozen %s at %d rupees a dozen, and sells each one for %d rupees. What is the profit?" % (name, N, goods, x, y),
              W("q", "%d dozen at ₹%d per dozen. Sold at ₹%d each." % (N, x, y), "given", True), W("f", "1 dozen = 12", label=True),
              W("q2", "Profit = ?", label=True), W("r", "Profit = money in − money out", label=True)),
            B("Money out first. %d dozen at %d rupees a dozen: %d times %d is %d." % (N, x, N, x, cost),
              W("s1", "%d × %d = %d" % (N, x, cost)), NOTE("s1", "= %d" % cost, "cost price")),
            B("Now money in. The price is for one %s, so how many %s are there?" % (one_word, goods),
              ask=ASK(["%d" % (N * 12), "%d" % N, "%d" % (N * 10)], 0, "A dozen is 12. So %d dozen is %d lots of 12." % (N, N), rot=k)),
            B("%d times 12 is %d %s." % (N, N * 12, goods), W("s2", "%d × 12 = %d" % (N, N * 12))),
            B("Each sells for %d rupees. %d times %d is %d rupees coming in." % (y, N * 12, y, sales),
              W("s3", "%d × %d = %d" % (N * 12, y, sales)), NOTE("s3", "= %d" % sales, "selling price")),
            B("Money in is more than money out, so it is a profit. %d minus %d is %d." % (sales, cost, prof),
              W("s4", "%d − %d = %d" % (sales, cost, prof)), W("ans", "Profit = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Check it another way. One dozen sells for 12 times %d, which is %d, a profit of %d on each dozen. %d dozen give %d times %d, which is %d." % (
                y, 12 * y, 12 * y - x, N, N, 12 * y - x, prof),
              W("k1", "12 × %d = %d" % (y, 12 * y)), W("k2", "%d − %d = %d" % (12 * y, x, 12 * y - x)),
              W("k3", "%d × %d = %d" % (N, 12 * y - x, prof))),
            B("So when one price is per dozen and the other is for one, count everything the same way before you compare."),
        ]
        note = "Yes! The cost is ₹%d and %d %s sell for ₹%d, so the profit is ₹%d." % (cost, N * 12, goods, sales, prof)
        key = ("doz", N, x, y)
    else:
        x = rng.choice(range(30, 301, 6))
        p = rng.choice([10, 20, 25, 40, 50, 60, 20])
        sp_doz = F(x) * (100 + p) / 100
        retry_unless(sp_doz.denominator == 1 and sp_doz % 12 == 0)
        y = int(sp_doz) // 12
        prof = 12 * y - x
        need(F(prof * 100, x) == p, "dozens per cent two ways")
        q = "A shopkeeper buys %s at ₹%d per dozen and sells them at ₹%d each. What is his profit per cent?" % (goods, x, y)
        ans = pct(p)
        wrong = []
        if prof != p:
            wrong.append((pct(prof), "This is the profit in rupees on a dozen, not the profit per cent."))
        on_sp = F(prof * 100, 12 * y)
        if clean(on_sp):
            wrong.append((pct(on_sp), "This compares the profit with the selling price. The per cent is worked out on the cost price."))
        wrong.append((pct(100 + p), "This is the selling price as a per cent of the cost price. Compare only the profit with the cost price."))
        on_one = F((y * 12 - x) * 100, x * 12)
        if clean(on_one) and on_one != p:
            wrong.append((pct(on_one), "This shares the profit on a dozen as if it were the profit on each one. Keep both amounts for a dozen."))
        hints = [
            "Compare the same amount: work out what one dozen sells for.",
            "One dozen sells for 12 × ₹%d. Find the profit on a dozen and compare it with the ₹%d it cost." % (y, x),
            "A similar one: bought at ₹24 a dozen and sold at ₹3 each, a dozen sells for ₹36, a profit of ₹12 on ₹24, which is 50%.",
        ]
        steps = [
            "One dozen sells for 12 × %d = ₹%d." % (y, 12 * y),
            "Profit on a dozen = %d − %d = ₹%d." % (12 * y, x, prof),
            "Profit per cent = %d ÷ %d × 100 = %d." % (prof, x, p),
            "So the profit is %s." % ans,
        ]
        g = __import__("math").gcd(prof, x)
        beats = [
            B("The shopkeeper pays %d rupees for a dozen %s, and sells each one for %d rupees. We want the profit per cent." % (x, goods, y),
              W("q", "Cost ₹%d per dozen. Sold at ₹%d each." % (x, y), "given", True), W("q2", "Profit = ? %", label=True)),
            B("The two prices are for different amounts. To compare them, what should we work out?",
              W("f", "1 dozen = 12", label=True),
              ask=ASK(["what one dozen sells for", "%d − %d" % (x, y), "what one costs, %d ÷ %d" % (x, y)], 0,
                      "The cost is for a dozen, so find the selling price of a dozen too. Then both are about the same 12 %s." % goods, rot=k)),
            B("One dozen is 12 %s at %d rupees each. 12 times %d is %d." % (goods, y, y, 12 * y),
              W("s1", "12 × %d = %d" % (y, 12 * y)), NOTE("s1", "= %d" % (12 * y), "selling price")),
            B("So each dozen costs %d and sells for %d. %d minus %d is a profit of %d on each dozen." % (x, 12 * y, 12 * y, x, prof),
              W("s2", "%d − %d = %d" % (12 * y, x, prof)), NOTE("s2", "= %d" % prof, "profit")),
            B("The per cent is worked on the cost price, %d. So %d out of %d. Make the bottom 100 to read it as a per cent." % (x, prof, x),
              W("s3", "%d/%d = %d/%d = %d/100" % (prof, x, prof // g, x // g, p))),
            B("%d out of 100 is %d per cent." % (p, p), W("ans", "%s Profit" % ans, "answer", True), MARK("ans", ans)),
            B("Check: %d per cent of %d is %d, and %d plus %d is %d, what a dozen sells for." % (p, x, prof, x, prof, 12 * y),
              W("c1", "%d%% of %d = %d" % (p, x, prof)), W("c2", "%d + %d = %d" % (x, prof, 12 * y))),
            B("So put both prices on the same amount first, then take the profit per cent on the cost price."),
        ]
        note = "Yes! A dozen sells for ₹%d, a profit of ₹%d on ₹%d, which is %s." % (12 * y, prof, x, ans)
        key = ("dozp", x, y)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=key)


PAIRS = [("a cow", "a goat"), ("a cycle", "a sewing machine"), ("a table", "a chair"), ("a radio", "a fan"),
         ("a TV", "a fridge"), ("a cupboard", "a bed")]


def m_two_items(rng, k):
    tpl = "ab"[k % 2]
    name, he, his, him = person(rng)
    one, two = rng.choice(PAIRS)
    C = rng.choice(range(200, 3001, 100))
    p = rng.choice([10, 15, 20, 25, 30])
    l = rng.choice([5, 10, 15, 20, 25])
    retry_unless(p != l)
    gain, loss = F(C) * p / 100, F(C) * l / 100
    retry_unless(gain.denominator == 1 and loss.denominator == 1)
    gain, loss = int(gain), int(loss)
    s1, s2 = C + gain, C - loss
    need(s1 + s2 == 2 * C + F(C) * (p - l) / 100, "two items two ways")
    q_story = "%s buys %s and %s for ₹%d each. %s sells %s at a profit of %d%% and %s at a loss of %d%%." % (
        name, one, two, C, cap(he), one.replace("a ", "the ", 1), p, two.replace("a ", "the ", 1), l)
    if tpl == "a":
        q = q_story + " How much does %s get for the two altogether?" % he
        total = s1 + s2
        ans = rs(total)
        wrong = [(rs(2 * C), "This leaves out the profit and the loss. Find each selling price first."),
                 (rs(2 * C + gain + loss), "This adds the loss as if it were a profit. A loss is taken away."),
                 (rs(2 * C + p - l), "This uses the per cents as if they were rupees.")]
        last = "So %s gets ₹%d altogether." % (he, total)
    else:
        q = q_story + " What is %s overall profit or loss?" % his
        net = gain - loss
        kind = "Profit" if net > 0 else "Loss"
        other = "Loss" if net > 0 else "Profit"
        ans = "%s of ₹%d" % (kind, abs(net))
        wrong = [("%s of ₹%d" % (other, abs(net)), "This swaps profit and loss. Compare the profit on one with the loss on the other."),
                 ("%s of ₹%d" % (kind, abs(p - l)), "This uses the per cents as if they were rupees. Work out each per cent of the cost price."),
                 ("%s of ₹%d" % ("Profit" if gain > loss else "Loss", max(gain, loss)), "This is only the bigger of the two. Set the profit against the loss."),
                 ("%s of ₹%d" % (kind, gain + loss), "This adds the profit and the loss. One is set against the other.")]
        last = "So there is a %s of ₹%d." % (kind.lower(), abs(net))
    hints = [
        "Both cost the same, ₹%d. Work out the profit on one and the loss on the other." % C,
        "The profit is %d%% of ₹%d and the loss is %d%% of ₹%d." % (p, C, l, C),
        "A similar one: two things at ₹500 each, 10% profit on one (₹50) and 20% loss on the other (₹100): they bring ₹550 and ₹400, a loss of ₹50 overall.",
    ]
    steps = [
        "Profit = %d%% of %d = ₹%d, so the first sells for %d + %d = ₹%d." % (p, C, gain, C, gain, s1),
        "Loss = %d%% of %d = ₹%d, so the second sells for %d − %d = ₹%d." % (l, C, loss, C, loss, s2),
    ]
    if tpl == "a":
        steps.append("Altogether = %d + %d = ₹%d." % (s1, s2, s1 + s2))
    else:
        steps.append("Overall: %d − %d = ₹%d." % (max(gain, loss), min(gain, loss), abs(gain - loss)))
    steps.append(last)
    say1, ops1, _ = pct_work(p, C, "d", "profit")
    say2, ops2, _ = pct_work(l, C, "c", "loss")
    beats = [
        B("%s pays %d rupees each for two things. One is sold at a profit of %d per cent, the other at a loss of %d per cent." % (name, C, p, l),
          W("q", "%s: ₹%d, profit %d%%. %s: ₹%d, loss %d%%." % (cap(one.split(" ", 1)[1]), C, p, cap(two.split(" ", 1)[1]), C, l)[:60], "given", True),
          W("q2", ("Money he got altogether = ?" if tpl == "a" else "Overall profit or loss = ?").replace("he", he), label=True)),
        B("Two things, so two little sums. Start with the first one. " + say1, *ops1),
        B("The first made a profit of %d rupees. So what did it sell for?" % gain,
          ask=ASK(["%d + %d" % (C, gain), "%d − %d" % (C, gain), "%d" % gain], 0,
                  "A profit means getting more than was paid. So we add the %d on to the %d." % (gain, C), rot=k)),
        B("%d plus %d is %d." % (C, gain, s1), W("d3", "%d + %d = %d" % (C, gain, s1))),
        B("Now the second one. " + say2, *ops2),
        B("A loss means getting less than was paid. %d take away %d is %d." % (C, loss, s2), W("c3", "%d − %d = %d" % (C, loss, s2))),
    ]
    if tpl == "a":
        beats += [
            B("The question wants all the money %s got. %d plus %d is %d." % (he, s1, s2, s1 + s2),
              W("t1", "%d + %d = %d" % (s1, s2, s1 + s2)), W("ans", "Altogether = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Check: %s paid %d for both. The profit and the loss differ by %d. It matches." % (he, 2 * C, abs(gain - loss)),
              W("k1", "%d + %d = %d" % (C, C, 2 * C)), W("k2", "%d %s %d = %d" % (2 * C, "+" if gain > loss else "−", abs(gain - loss), s1 + s2))),
        ]
    else:
        big, small = max(gain, loss), min(gain, loss)
        beats += [
            B("Now set one against the other: a profit of %d and a loss of %d. Which is bigger?" % (gain, loss),
              ask=ASK(["the %s, %d" % ("profit" if gain > loss else "loss", big), "the %s, %d" % ("loss" if gain > loss else "profit", small), "they are equal"], 0,
                      "Compare the two amounts in rupees, not the per cents. %d is more than %d." % (big, small), rot=k + 1)),
            B("%d minus %d is %d. So overall there is a %s of %d rupees." % (big, small, big - small, kind.lower(), big - small),
              W("t1", "%d − %d = %d" % (big, small, big - small)), W("ans", "%s of %s" % (kind, rs(big - small)), "answer", True), MARK("ans", rs(big - small))),
            B("Check: %s got %d plus %d, which is %d, for things that cost %d." % (he, s1, s2, s1 + s2, 2 * C),
              W("k1", "%d + %d = %d" % (s1, s2, s1 + s2)), W("k2", "%d + %d = %d" % (C, C, 2 * C))),
        ]
    beats.append(B("So take one thing at a time. A profit is added to the cost price, a loss is taken away. Then answer exactly what is asked."))
    note = ("Yes! They sell for ₹%d and ₹%d, which is ₹%d altogether." % (s1, s2, s1 + s2)) if tpl == "a" else \
        ("Yes! A profit of ₹%d against a loss of ₹%d leaves a %s of ₹%d." % (gain, loss, kind.lower(), abs(gain - loss)))
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("two", C, p, l, tpl))


def m_discount(rng, k):
    tpl = "ab"[k % 2]
    thing, step = rng.choice(ITEMS)
    M = rng.choice(range(step * 4, 5001, step))
    d = rng.choice([5, 10, 15, 20, 25, 30, 40])
    off = F(M) * d / 100
    retry_unless(off.denominator == 1)
    off = int(off)
    S = M - off
    need(F(S * 100, M) == 100 - d, "discount two ways")
    name, he, his, him = person(rng)
    if tpl == "a":
        q = "%s is marked at ₹%d. The shop gives a discount of %d%%. How much does %s pay for it?" % (cap(a_an(thing)), M, d, name)
        ans = rs(S)
        wrong = [(rs(off), "This is the discount only. Take it away from the marked price."),
                 (rs(M - d), "This takes away the per cent as if it were rupees. Work out %d%% of the marked price first." % d),
                 (rs(M + off), "This adds the discount. A discount makes the price lower.")]
    else:
        q = "%s marked at ₹%d is sold for ₹%d. What discount per cent is given?" % (cap(a_an(thing)), M, S)
        ans = pct(d)
        wrong = []
        if off != d:
            wrong.append((pct(off), "This is the discount in rupees, not the per cent. Compare it with the marked price."))
        on_sp = F(off * 100, S)
        if clean(on_sp):
            wrong.append((pct(on_sp), "This compares the discount with the selling price. A discount is worked out on the marked price."))
        wrong.append((pct(100 - d), "This is the price paid as a per cent of the marked price. Find the part taken off."))
        wrong.append((pct(2 * d), "This doubles the per cent. Share the discount over the hundreds of the marked price."))
    hints = [
        "A discount is always a per cent of the marked price." if tpl == "a" else "First find the discount in rupees: the marked price take away the price paid.",
        ("Find %d%% of ₹%d, then take it away from ₹%d." % (d, M, M)) if tpl == "a" else ("The discount is ₹%d − ₹%d. Then compare it with ₹%d." % (M, S, M)),
        "A similar one: 10% off a marked price of ₹400 is ₹40 off, so the price is ₹360.",
    ]
    if tpl == "a":
        steps = ["Discount = %d%% of %d = ₹%d." % (d, M, off), "Price paid = %d − %d = ₹%d." % (M, off, S), "So %s pays ₹%d." % (name, S)]
        say1, ops1, _ = pct_work(d, M, "p", "discount")
        beats = [
            B("%s has a price tag of %d rupees, and there is a discount of %d per cent. What is paid?" % (cap(a_an(thing)), M, d),
              W("q", "Marked price ₹%d. Discount %d%%." % (M, d), "given", True), W("q2", "Price paid = ?", label=True)),
            B("The discount is %d per cent. Of which amount?" % d,
              ask=ASK(["of the marked price, ₹%d" % M, "of the price paid", "of 100 rupees"], 0,
                      "A discount is always taken off the marked price, the price on the tag. That is %d rupees." % M, rot=k)),
            B(say1, *ops1, MARK("q", "₹%d" % M, "box")),
            B("The discount is %d rupees. So what is paid?" % off,
              ask=ASK(["%d − %d" % (M, off), "%d + %d" % (M, off), "%d" % off], 0,
                      "A discount is money taken off the price, so we take %d away from %d." % (off, M), rot=k + 1)),
            B("%d minus %d is %d. So %s pays %d rupees." % (M, off, S, name, S),
              W("s2", "%d − %d = %d" % (M, off, S)), W("ans", "Price paid = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Check: %d plus %d is %d, the marked price." % (S, off, M), W("c1", "%d + %d = %d" % (S, off, M))),
            B("So for a discount: find the per cent of the marked price, then take it off."),
        ]
        note = "Yes! %d%% of ₹%d is ₹%d, and ₹%d − ₹%d is ₹%d." % (d, M, off, M, off, S)
    else:
        steps = ["Discount = %d − %d = ₹%d." % (M, S, off), "Discount per cent = %d ÷ %d × 100 = %d." % (off, M, d), "So the discount is %s." % ans]
        g = __import__("math").gcd(off, M)
        beats = [
            B("The price tag says %d rupees, but it is sold for %d rupees. What discount per cent is that?" % (M, S),
              W("q", "Marked price ₹%d. Sold for ₹%d." % (M, S), "given", True), W("q2", "Discount = ? %", label=True)),
            B("First the discount in rupees. %d minus %d is %d." % (M, S, off),
              W("s1", "%d − %d = %d" % (M, S, off)), NOTE("s1", "= %d" % off, "discount")),
            B("To make %d rupees a per cent, we compare it with which amount?" % off,
              ask=ASK(["the marked price, ₹%d" % M, "the price paid, ₹%d" % S, "100 rupees"], 0,
                      "A discount per cent is always worked out on the marked price, the price on the tag.", rot=k)),
            B("So %d out of %d. Make the bottom 100 to read it as a per cent." % (off, M),
              W("s2", "%d/%d = %d/%d = %d/100" % (off, M, off // g, M // g, d)) if (M // g) != 100 and 100 % (M // g) == 0
              else W("s2", "%d/%d = %d/100" % (off, M, d))),
            B("%d out of 100 is %d per cent." % (d, d), W("ans", "Discount = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Check: %d per cent of %d is %d, and %d minus %d is %d, the price paid." % (d, M, off, M, off, S),
              W("c1", "%d%% of %d = %d" % (d, M, off)), W("c2", "%d − %d = %d" % (M, off, S))),
            B("So find the discount in rupees, then compare it with the marked price."),
        ]
        note = "Yes! ₹%d off a marked price of ₹%d is %s." % (off, M, ans)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("disc", M, d, tpl))


def m_overheads(rng, k):
    tpl = "ab"[k % 2]
    name, he, his, him = person(rng)
    thing = rng.choice(["an old scooter", "an old cycle", "a used sewing machine", "an old almirah", "a second-hand fridge"])
    C = rng.choice(range(400, 8001, 100))
    R = rng.choice(range(50, 2001, 50))
    total = C + R
    retry_unless(total % 100 == 0 and R * 3 <= C)
    p = rng.choice([5, 10, 15, 20, 25, 30, 40])
    prof = F(total) * p / 100
    retry_unless(prof.denominator == 1)
    prof = int(prof)
    S = total + prof
    need(F(S - total, total) * 100 == p, "overheads two ways")
    if tpl == "a":
        q = "%s buys %s for ₹%d and spends ₹%d on repairs. %s sells it for ₹%d. What is %s profit per cent?" % (name, thing, C, R, cap(he), S, his)
        ans = pct(p)
        wrong = []
        noR = F((S - C) * 100, C)
        if clean(noR):
            wrong.append((pct(noR), "This leaves the repairs out of the cost price. Everything spent is part of the cost."))
        if prof != p:
            wrong.append((pct(prof), "This is the profit in rupees, not the profit per cent."))
        on_sp = F(prof * 100, S)
        if clean(on_sp):
            wrong.append((pct(on_sp), "This compares the profit with the selling price. The per cent is worked out on the cost price."))
        wrong.append((pct(100 + p), "This is the selling price as a per cent of the cost price. Compare only the profit with the cost price."))
        hints = [
            "The cost price is everything %s spent: the price and the repairs together." % he,
            "The cost price is ₹%d + ₹%d. Find the profit, then how much that is for every 100 rupees of the cost price." % (C, R),
            "A similar one: bought for ₹250, ₹50 on repairs, sold for ₹360: the cost is ₹300, the profit ₹60, which is ₹20 on each hundred, so 20%.",
        ]
        steps = [
            "Cost price = %d + %d = ₹%d." % (C, R, total),
            "Profit = %d − %d = ₹%d." % (S, total, prof),
            "Profit per cent = %d ÷ %d = %d (the cost price has %d hundreds)." % (prof, total // 100, p, total // 100),
            "So the profit is %s." % ans,
        ]
        sayh, opsh, got = per_hundred(prof, total, "h")
        need(got == p, "per hundred route")
        beats = [
            B("%s pays %d rupees, then spends %d more on repairs, and sells it for %d rupees. We want the profit per cent." % (name, C, R, S),
              W("q", "Bought ₹%d, repairs ₹%d. Sold for ₹%d." % (C, R, S), "given", True), W("q2", "Profit = ? %", label=True)),
            B("What is the cost price here?",
              ask=ASK(["₹%d, the price and the repairs" % total, "₹%d, the price only" % C, "₹%d, the repairs only" % R], 0,
                      "The cost price is all the money spent to get it ready to sell. The repairs count too.", rot=k)),
            B("%d plus %d is %d. That is the cost price." % (C, R, total),
              W("s1", "%d + %d = %d" % (C, R, total)), NOTE("s1", "= %d" % total, "cost price")),
            B("The profit is %d minus %d, which is %d rupees." % (S, total, prof),
              W("s2", "%d − %d = %d" % (S, total, prof)), NOTE("s2", "= %d" % prof, "profit")),
            B(sayh, *opsh) if F(p, 100).denominator > 12 else
            B("As a per cent of the cost price: %d out of %d. That is %s, and %s is %d out of 100." % (
                prof, total, frac_words(F(p, 100)), frac_words(F(p, 100)), p),
              W("h", "%d/%d = %d/%d = %d/100" % (prof, total, F(p, 100).numerator, F(p, 100).denominator, p))),
            B("%d out of every 100. So the profit is %d per cent." % (p, p), W("ans", "Profit = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Check: %d per cent of %d is %d times %d, which is %d. And %d plus %d is %d, the selling price." % (p, total, total // 100, p, prof, total, prof, S),
              W("c1", "%d%% of %d = %d × %d = %d" % (p, total, total // 100, p, prof)), W("c2", "%d + %d = %d" % (total, prof, S))),
            B("So add every rupee spent to the cost price before working out the profit per cent."),
        ]
        note = "Yes! The cost is ₹%d and the profit ₹%d, which is %d on every hundred." % (total, prof, p)
    else:
        q = "%s buys %s for ₹%d and spends ₹%d on repairs. At what price must %s sell it to make a profit of %d%%?" % (name, thing, C, R, he, p)
        ans = rs(S)
        pc = F(C) * p / 100
        wrong = []
        if clean(pc):
            wrong.append((rs(C + pc), "This leaves out the repairs. The cost price is the price and the repairs together."))
            wrong.append((rs(C + pc + R), "This works the profit out on the price only, then adds the repairs on. The profit is on the whole cost."))
        wrong.append((rs(total + p), "This uses the per cent as if it were rupees."))
        wrong.append((rs(prof), "This is only the profit. Add it to the cost price."))
        hints = [
            "The cost price is everything %s spent: the price and the repairs together." % he,
            "The cost price is ₹%d + ₹%d. Find %d%% of it and add that on." % (C, R, p),
            "A similar one: bought for ₹250 with ₹50 of repairs costs ₹300. For a 20% profit, add ₹60: sell for ₹360.",
        ]
        steps = [
            "Cost price = %d + %d = ₹%d." % (C, R, total),
            "Profit = %d%% of %d = ₹%d." % (p, total, prof),
            "Selling price = %d + %d = ₹%d." % (total, prof, S),
            "So %s must sell it for ₹%d." % (he, S),
        ]
        say1, ops1, _ = pct_work(p, total, "p", "profit")
        beats = [
            B("%s pays %d rupees and spends %d on repairs. %s wants a profit of %d per cent. What should the selling price be?" % (name, C, R, cap(he), p),
              W("q", "Bought ₹%d, repairs ₹%d. Profit %d%%." % (C, R, p), "given", True), W("q2", "Selling price = ?", label=True)),
            B("The profit is a per cent of the cost price. What is the cost price here?",
              ask=ASK(["₹%d, the price and the repairs" % total, "₹%d, the price only" % C, "₹%d, the repairs only" % R], 0,
                      "The cost price is all the money spent to get it ready to sell. The repairs count too.", rot=k)),
            B("%d plus %d is %d. That is the cost price." % (C, R, total),
              W("s1", "%d + %d = %d" % (C, R, total)), NOTE("s1", "= %d" % total, "cost price")),
            B(say1, *ops1),
            B("A profit is added on. %d plus %d is %d." % (total, prof, S),
              W("s3", "%d + %d = %d" % (total, prof, S)), W("ans", "Selling price = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Check: %d is %d more than the cost price, %d, and %d is %d per cent of %d." % (S, prof, total, prof, p, total)),
            B("So add every rupee spent to the cost price first. Then work out the profit on the whole cost."),
        ]
        note = "Yes! The cost is ₹%d, and %d%% of it is ₹%d, so sell for ₹%d." % (total, p, prof, S)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("over", C, R, p, tpl))


def m_rate_groups(rng, k):
    tpl = "ab"[k % 2]
    name, he, his, him = person(rng)
    if tpl == "a":
        goods = rng.choice(["pencils", "pens", "erasers", "balloons", "candles"])
        c = rng.choice([2, 3, 4, 5, 6, 8])
        g = rng.choice([3, 4, 5, 6])
        gp = rng.choice(range(c * g + 1, c * g * 2))
        N = rng.choice(range(g * 10, 361, g))
        retry_unless(N % g == 0 and N % 12 == 0)
        cost = N * c
        groups = N // g
        sales = groups * gp
        prof = sales - cost
        need(F(prof) == N * (F(gp, g) - c), "groups two ways")
        retry_unless(prof > 0 and prof != gp)
        q = "A shopkeeper buys %d %s at ₹%d each and sells them at %d for ₹%d. What is his total profit?" % (N, goods, c, g, gp)
        ans = rs(prof)
        wrong = [(rs(sales), "This is all the money taken in. Take away what the %s cost." % goods),
                 (rs(gp - c * g), "This is the profit on one group of %d only." % g),
                 (rs(N * gp - cost), "This takes ₹%d as the price of each one, but it is the price of %d." % (gp, g))]
        hints = [
            "Work out the total cost, and the total money taken in, then find the difference.",
            "The cost is %d × ₹%d. The %s are sold in groups of %d, so there are %d ÷ %d groups at ₹%d a group." % (N, c, goods, g, N, g, gp),
            "A similar one: 60 pens at ₹2 each cost ₹120. Sold at 3 for ₹8, that is 20 groups, ₹160, so the profit is ₹40.",
        ]
        steps = [
            "Cost = %d × %d = ₹%d." % (N, c, cost),
            "Groups of %d: %d ÷ %d = %d; money in = %d × %d = ₹%d." % (g, N, g, groups, groups, gp, sales),
            "Profit = %d − %d = ₹%d." % (sales, cost, prof),
            "So the total profit is ₹%d." % prof,
        ]
        beats = [
            B("The shopkeeper buys %d %s at %d rupees each, and sells them %d for %d rupees. What is the profit?" % (N, goods, c, g, gp),
              W("q", "Buys %d at ₹%d each. Sells %d for ₹%d." % (N, c, g, gp), "given", True), W("q2", "Profit = ?", label=True),
              W("r", "Profit = money in − money out", label=True)),
            B("Money out first. %d times %d is %d rupees." % (N, c, cost), W("s1", "%d × %d = %d" % (N, c, cost)), NOTE("s1", "= %d" % cost, "cost price")),
            B("He sells them in groups of %d. How many groups are there?" % g,
              ask=ASK(["%d ÷ %d" % (N, g), "%d × %d" % (N, g), "%d ÷ %d" % (N, gp)], 0,
                      "Each group holds %d, so count how many lots of %d fit into %d." % (g, g, N), rot=k)),
            B("%d divided by %d is %d groups." % (N, g, groups), W("s2", "%d ÷ %d = %d" % (N, g, groups))),
            B("Each group brings %d rupees. %d times %d is %d rupees coming in." % (gp, groups, gp, sales),
              W("s3", "%d × %d = %d" % (groups, gp, sales)), NOTE("s3", "= %d" % sales, "selling price")),
            B("%d minus %d is %d. That is the profit." % (sales, cost, prof),
              W("s4", "%d − %d = %d" % (sales, cost, prof)), W("ans", "Profit = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Check: each group costs %d times %d, which is %d, and sells for %d, a profit of %d. %d groups give %d." % (g, c, g * c, gp, gp - g * c, groups, prof),
              W("k1", "%d × %d = %d" % (g, c, g * c)), W("k2", "%d − %d = %d" % (gp, g * c, gp - g * c)),
              W("k3", "%d × %d = %d" % (groups, gp - g * c, prof))),
            B("So when things are sold in groups, count the groups first."),
        ]
        note = "Yes! The cost is ₹%d and %d groups bring ₹%d, a profit of ₹%d." % (cost, groups, sales, prof)
        key = ("grpA", N, c, g, gp)
    else:
        goods = rng.choice(["oranges", "apples", "lemons", "mangoes", "guavas"])
        a, pa = rng.choice([(4, 10), (5, 10), (3, 10), (4, 12), (5, 12), (6, 15), (2, 5), (4, 18)])
        b, pb = rng.choice([(3, 9), (2, 6), (4, 14), (3, 12), (2, 7), (5, 20), (3, 10), (2, 8)])
        cpe, spe = F(pa, a), F(pb, b)
        retry_unless(spe > cpe and pa != pb and clean(cpe) and clean(spe))
        N = rng.choice(range(12, 241, 12))
        retry_unless(N % a == 0 and N % b == 0)
        cost, sales = N * cpe, N * spe
        prof = sales - cost
        retry_unless(prof.denominator == 1 and cost.denominator == 1)
        need(prof == N // b * pb - N // a * pa, "rates two ways")
        q = "%s buys %s at %d for ₹%d and sells them at %d for ₹%d. How much profit does %s make on %d %s?" % (name, goods, a, pa, b, pb, he, N, goods)
        ans = rs(prof)
        wrong = [(rs(sales), "This is all the money taken in. Take away what the %s cost." % goods),
                 (rs(cost), "This is what the %s cost, not the profit." % goods),
                 (rs(abs(pb - pa)), "This compares the two prices without looking at how many each one buys.")]
        hints = [
            "Find what all %d cost, and what all %d are sold for." % (N, N),
            "Buying: %d ÷ %d groups at ₹%d. Selling: %d ÷ %d groups at ₹%d." % (N, a, pa, N, b, pb),
            "A similar one: 30 lemons bought at 5 for ₹6 cost 6 × 6 = ₹36, and sold at 3 for ₹5 bring 10 × 5 = ₹50, a profit of ₹14.",
        ]
        steps = [
            "Cost: %d ÷ %d = %d groups, %d × %d = ₹%s." % (N, a, N // a, N // a, pa, n(cost)),
            "Money in: %d ÷ %d = %d groups, %d × %d = ₹%s." % (N, b, N // b, N // b, pb, n(sales)),
            "Profit = %s − %s = ₹%s." % (n(sales), n(cost), n(prof)),
            "So the profit is ₹%s." % n(prof),
        ]
        beats = [
            B("%s buys %s at %d for %d rupees and sells them at %d for %d rupees. We want the profit on %d of them." % (name, goods, a, pa, b, pb, N),
              W("q", "Buys %d for ₹%d. Sells %d for ₹%d." % (a, pa, b, pb), "given", True), W("q2", "Profit on %d = ?" % N, label=True)),
            B("Money out first. They are bought in groups of %d. How many groups make %d?" % (a, N),
              ask=ASK(["%d ÷ %d" % (N, a), "%d × %d" % (N, a), "%d ÷ %d" % (N, pa)], 0, "Each group holds %d, so count the lots of %d in %d." % (a, a, N), rot=k)),
            B("%d divided by %d is %d groups, at %d rupees each: %d times %d is %s." % (N, a, N // a, pa, N // a, pa, n(cost)),
              W("s1", "%d ÷ %d = %d" % (N, a, N // a)), W("s2", "%d × %d = %s" % (N // a, pa, n(cost))), NOTE("s2", "= %s" % n(cost), "cost price")),
            B("Money in. They are sold in groups of %d. %d divided by %d is %d groups, at %d rupees: %d times %d is %s." % (b, N, b, N // b, pb, N // b, pb, n(sales)),
              W("s3", "%d ÷ %d = %d" % (N, b, N // b)), W("s4", "%d × %d = %s" % (N // b, pb, n(sales))), NOTE("s4", "= %s" % n(sales), "selling price")),
            B("Money in is more than money out, so it is a profit. %s minus %s is %s." % (n(sales), n(cost), n(prof)),
              W("s5", "%s − %s = %s" % (n(sales), n(cost), n(prof))), W("ans", "Profit = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Check it for one. Each costs %d divided by %d, which is %s, and sells for %d divided by %d, which is %s." % (pa, a, n(cpe), pb, b, n(spe)),
              W("k1", "%d ÷ %d = %s" % (pa, a, n(cpe))), W("k2", "%d ÷ %d = %s" % (pb, b, n(spe)))),
            B("So when the rates are for different groups, work out the totals for the same number of things, then compare."),
        ]
        note = "Yes! %d cost ₹%s and sell for ₹%s, a profit of ₹%s." % (N, n(cost), n(sales), n(prof))
        key = ("grpB", a, pa, b, pb, N)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=key)


# ── Hard ─────────────────────────────────────────────────────────────────────

def h_reprice(rng, k):
    tpl = "ab"[k % 2]
    thing, _ = rng.choice(ITEMS)
    if tpl == "a":
        l = rng.choice([10, 20, 25])
        g = rng.choice([10, 20, 25, 30, 50])
        pieces = PIECES[l]
        s1_pieces = pieces - 1
    else:
        l = rng.choice([10, 20, 25])  # here: the first gain
        g = rng.choice([30, 40, 50, 60])
        retry_unless(g > l)
        pieces = PIECES[l]
        s1_pieces = pieces + 1
    one = rng.choice(range(10, 301, 5))
    C = one * pieces
    S1 = one * s1_pieces
    S2 = F(C) * (100 + g) / 100
    retry_unless(S2.denominator == 1 and 200 <= C <= 5000)
    S2 = int(S2)
    need(S2 == F(S1) * (100 + g) / (100 - l if tpl == "a" else 100 + l), "re-price two ways")
    word1 = "loses" if tpl == "a" else "gains"
    q = "By selling %s for ₹%d, a shopkeeper %s %d%%. At what price should he sell it to gain %d%%?" % (a_an(thing), S1, word1, l, g)
    ans = rs(S2)
    gs = F(S1) * g / 100
    wrong = [(rs(C), "This is the cost price. Now add the %d%% gain to it." % g)]
    if clean(gs):
        wrong.append((rs(S1 + gs), "This works out %d%% of the old selling price. The gain is a per cent of the cost price." % g))
    both = F(S1) * (g + l if tpl == "a" else g - l) / 100
    if clean(both) and both > 0:
        wrong.append((rs(S1 + both), "This works out the change as a per cent of the old selling price. Find the cost price first."))
    wrong.append((rs(S1 + g), "This uses the per cent as if it were rupees."))
    hints = [
        "First find the cost price. Call it 100%%; ₹%d is then %d%%." % (S1, 100 - l if tpl == "a" else 100 + l),
        "Cut the cost price into %d pieces of %d%%. ₹%d is %d pieces. Then add %d%% of the cost price." % (pieces, l, S1, s1_pieces, g),
        "A similar one: selling for ₹90 at a loss of 10% means ₹90 is 9 pieces of ₹10, so the cost price is ₹100. To gain 20%, sell for ₹120.",
    ]
    hints = [h.replace("%%", "%") for h in hints]
    steps = [
        ("₹%d is %d pieces of %d%% of the cost price, so one piece = %d ÷ %d = ₹%d." % (S1, s1_pieces, l, S1, s1_pieces, one)).replace("%%", "%"),
        "Cost price = %d × %d = ₹%d." % (pieces, one, C),
        "Gain = %d%% of %d = ₹%d; new selling price = %d + %d = ₹%d." % (g, C, S2 - C, C, S2 - C, S2),
        "So he should sell it for ₹%d." % S2,
    ]
    say2, ops2, got = pct_work(g, C, "g", "gain")
    need(got == S2 - C, "gain route")
    beats = [
        B("Selling for %d rupees, the shopkeeper %s %d per cent. We want the price that gives a gain of %d per cent." % (S1, word1, l, g),
          W("q", "Sold for ₹%d: %s %d%%." % (S1, "loss" if tpl == "a" else "gain", l), "given", True), W("q2", "Price for a gain of %d%% = ?" % g, label=True)),
        B("Both per cents are of the cost price, so find that first. Is %d per cent of %d rupees the right thing to work out?" % (l, S1),
          ask=ASK(["no: the per cent is of the cost price", "yes: it is the %s" % ("loss" if tpl == "a" else "gain"), "yes: then add it"], 0,
                  "A profit or loss per cent is always of the cost price. %d rupees is a selling price, so we cannot take the per cent of it." % S1, rot=k)),
        B("Call the cost price 100 per cent: %d pieces of %d per cent. The selling price is %d of those pieces." % (pieces, l, s1_pieces),
          W("w", "%d × %d%% = 100%%" % (pieces, l)), W("w2", "%d × %d%% = %d%%" % (s1_pieces, l, s1_pieces * l))),
        B("%d pieces are %d rupees, so one piece is %d divided by %d, which is %d." % (s1_pieces, S1, S1, s1_pieces, one),
          W("s1", "%d ÷ %d = %d" % (S1, s1_pieces, one))),
        B("The cost price is %d pieces. %d times %d is %d rupees." % (pieces, pieces, one, C),
          W("s2", "%d × %d = %d" % (pieces, one, C)), NOTE("s2", "= %d" % C, "cost price")),
        B("Now the new gain, on the cost price. " + say2, *ops2),
        B("Add the gain on. %d plus %d is %d." % (C, S2 - C, S2),
          W("s4", "%d + %d = %d" % (C, S2 - C, S2)), W("ans", "Selling price = %s" % ans, "answer", True), MARK("ans", ans)),
        B("Check: at %d the shopkeeper gets %d more than the cost price, %d, and %d is %d per cent of it." % (S2, S2 - C, C, S2 - C, g)),
        B("So always get back to the cost price first. Every profit or loss per cent is measured from it."),
    ]
    return tpl, item(q=q, ans=ans, ans_note="Yes! The cost price is ₹%d, and %d%% more than that is ₹%d." % (C, g, S2),
                     wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("rep", S1, l, g, tpl))


def h_two_prices(rng, k):
    tpl = "ab"[k % 2]
    thing, _ = rng.choice(ITEMS)
    C = rng.choice(range(200, 5001, 10))
    L = rng.choice(range(20, 801, 10))
    retry_unless(L * 4 <= C)
    A = C - L
    P = L if tpl == "a" else 2 * L
    Bp = C + P
    if tpl == "a":
        need(F(A + Bp, 2) == C, "equal gap two ways")
        q = "When %s is sold for ₹%d, there is a loss. When it is sold for ₹%d, the profit is equal to that loss. What is the cost price?" % (a_an(thing), A, Bp)
        wrong = [(rs(Bp - A), "This is the gap between the two selling prices, not the cost price."),
                 (rs(A + Bp), "This adds the two prices but does not halve them."),
                 (rs(F(Bp - A, 2)), "This is the loss (and the profit), not the cost price.")]
    else:
        need(F(2 * A + Bp, 3) == C, "twice gap two ways")
        q = "When %s is sold for ₹%d, there is a loss. When it is sold for ₹%d, the profit is twice that loss. What is the cost price?" % (a_an(thing), A, Bp)
        mid = F(A + Bp, 2)
        wrong = [(rs(mid), "This takes the profit and the loss as equal. Here the profit is twice the loss."),
                 (rs(F(A + 2 * Bp, 3)), "This gives the bigger share of the gap to the loss. Here the profit is the bigger part."),
                 (rs(Bp - A), "This is the gap between the two selling prices, not the cost price."),
                 (rs(F(Bp - A, 3)), "This is the loss, not the cost price. Add it to the lower price.")]
    ans = rs(C)
    parts = 2 if tpl == "a" else 3
    hints = [
        "The cost price lies between the two selling prices. The gap between them is the loss and the profit together.",
        "The gap is ₹%d − ₹%d. It is made of the loss and the profit: %s." % (Bp, A, "two equal parts" if tpl == "a" else "one part of loss and two parts of profit"),
        "A similar one: sold for ₹80 is a loss, sold for ₹110 is a profit twice the loss. The gap of ₹30 is 3 parts, so the loss is ₹10 and the cost price ₹90.",
    ]
    steps = [
        "Gap between the prices = %d − %d = ₹%d = loss + profit." % (Bp, A, Bp - A),
        "The gap is %d equal parts, so the loss = %d ÷ %d = ₹%d." % (parts, Bp - A, parts, L),
        "Cost price = %d + %d = ₹%d." % (A, L, C),
        "So the cost price is ₹%d." % C,
    ]
    beats = [
        B("At %d rupees there is a loss. At %d rupees there is a profit, %s the loss. We want the cost price." % (A, Bp, "equal to" if tpl == "a" else "twice"),
          W("q", "₹%d gives a loss. ₹%d gives a profit %s." % (A, Bp, "equal to the loss" if tpl == "a" else "twice the loss"), "given", True),
          W("q2", "Cost price = ?", label=True)),
        B("Picture a line of prices. Where does the cost price sit?",
          ask=ASK(["between ₹%d and ₹%d" % (A, Bp), "below ₹%d" % A, "above ₹%d" % Bp], 0,
                  "Selling below the cost price gives a loss, and above it gives a profit. So the cost price is between the two.", rot=k)),
        B("So the gap from %d to %d is the loss and the profit together. %d minus %d is %d." % (A, Bp, Bp, A, Bp - A),
          W("s1", "%d − %d = %d" % (Bp, A, Bp - A)), W("l1", "Loss + profit = %d" % (Bp - A), label=True)),
        B("The profit is %s the loss. So the gap is how many parts the size of the loss?" % ("equal to" if tpl == "a" else "twice"),
          ask=ASK(["%d parts" % parts, "%d parts" % (parts + 1), "1 part"], 0,
                  "The loss is 1 part and the profit is %d. Together that is %d parts." % (parts - 1, parts), rot=k + 1)),
        B("%d divided by %d is %d. That is the loss." % (Bp - A, parts, L),
          W("s2", "%d ÷ %d = %d" % (Bp - A, parts, L)), NOTE("s2", "= %d" % L, "loss")),
        B("At %d rupees there was a loss of %d. So the cost price is %d plus %d, which is %d." % (A, L, A, L, C),
          W("s3", "%d + %d = %d" % (A, L, C)), W("ans", "Cost price = %s" % ans, "answer", True), MARK("ans", ans)),
        B("Check: %d minus %d is a profit of %d, and that is %s the loss of %d." % (Bp, C, P, "equal to" if tpl == "a" else "twice", L),
          W("c1", "%d − %d = %d" % (Bp, C, P))),
        B("So the two prices sit either side of the cost price. Split the gap into loss and profit, then step back to the cost price."),
    ]
    return tpl, item(q=q, ans=ans, ans_note="Yes! The gap of ₹%d splits into a loss of ₹%d and a profit of ₹%d, so the cost price is ₹%d." % (Bp - A, L, P, C),
                     wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("gap", A, Bp, tpl))


def h_chain(rng, k):
    tpl = "ab"[k % 2]
    names = rng.sample(["Arun", "Bala", "Chetan", "Dinesh", "Farida", "Gita", "Hari", "Jaya"], 3)
    thing, _ = rng.choice(ITEMS)
    p = rng.choice([10, 20, 25])
    q_ = rng.choice([10, 20, 25, 50] if tpl == "a" else [10, 20])
    if tpl == "a":
        C = rng.choice(range(100, 4001, 20))
        m = F(C) * (100 + p) / 100
        X = m * (100 + q_) / 100
        retry_unless(m.denominator == 1 and X.denominator == 1 and X <= 8000)
        need(F(X) * 100 / (100 + q_) * 100 / (100 + p) == C, "chain back two ways")
        q = "%s sells %s to %s at a profit of %d%%. %s sells it to %s at a profit of %d%%. If %s pays ₹%d, what did %s pay for it?" % (
            names[0], a_an(thing), names[1], p, names[1], names[2], q_, names[2], X, names[0])
        ans = rs(C)
        wrong = [(rs(m), "This is what %s paid. Go back one more step to %s." % (names[1], names[0]))]
        both = F(X) * (p + q_) / 100
        if both.denominator == 1:
            wrong.append((rs(X - both), "This takes both per cents off the last price. Each per cent is of a different cost price."))
        comb = F(X) * 100 / (100 + p + q_)
        if clean(comb):
            wrong.append((rs(comb), "This adds the two per cents into one. The second profit is on a bigger amount."))
        wrong.append((rs(X - p - q_), "This takes the per cents off as if they were rupees."))
        hints = [
            "Work backwards, one sale at a time. Start from what %s paid." % names[2],
            "₹%d is %d%% of what %s paid. Find that first, then go back again." % (X, 100 + q_, names[1]),
            "A similar one: after two 10% profits the price is ₹121. Back one step: ₹121 is 110%, so ₹110. Back again: ₹110 is 110%, so ₹100.",
        ]
        steps = [
            "%s paid 100%%; %s paid %d%% of that: %d × 100 ÷ %d = ₹%s." % (names[1], names[2], 100 + q_, X, 100 + q_, n(m)),
            "%s paid 100%%; %s paid %d%% of that: %s × 100 ÷ %d = ₹%d." % (names[0], names[1], 100 + p, n(m), 100 + p, C),
            "Check: %d%% of %d = %s, and %d%% of %s = %d." % (100 + p, C, n(m), 100 + q_, n(m), X),
            "So %s paid ₹%d." % (names[0], C),
        ]
        steps = [s.replace("%%", "%") for s in steps]
        beats = [
            B("%s sells to %s at a profit of %d per cent, and %s sells to %s at a profit of %d per cent. %s pays %d rupees. What did %s pay?" % (
                names[0], names[1], p, names[1], names[2], q_, names[2], X, names[0]),
              W("q", "%s to %s: +%d%%. %s to %s: +%d%%." % (names[0], names[1], p, names[1], names[2], q_), "given", True),
              W("q2", "%s pays ₹%d. %s paid = ?" % (names[2], X, names[0]), label=True)),
            B("Each profit is on a different cost price. Which price do we find first?",
              ask=ASK(["what %s paid" % names[1], "what %s paid" % names[0], "%d plus %d per cent" % (p, q_)], 0,
                      "Work backwards. %s's %d per cent profit is on what %s paid, so step back to that first." % (names[1], q_, names[1]), rot=k)),
            B("What %s paid is 100 per cent, and %s paid %d per cent of it. So one per cent is %d divided by %d." % (names[1], names[2], 100 + q_, X, 100 + q_),
              W("s1", "%d ÷ %d = %s" % (X, 100 + q_, n(F(X, 100 + q_)))), W("s2", "%s × 100 = %s" % (n(F(X, 100 + q_)), n(m)))),
            B("So %s paid %s rupees." % (names[1], n(m)), W("l1", "%s paid ₹%s" % (names[1], n(m)), label=True)),
            B("Step back again. %s rupees is %d per cent of what %s paid." % (n(m), 100 + p, names[0]),
              W("s3", "%s ÷ %d = %s" % (n(m), 100 + p, n(m / (100 + p)))), W("s4", "%s × 100 = %d" % (n(m / (100 + p)), C))),
            B("So %s paid %d rupees." % (names[0], C), W("ans", "%s paid %s" % (names[0], ans), "answer", True), MARK("ans", ans)),
            B("Check forwards: %d per cent of %d is %s, and %d per cent of %s is %d. It matches." % (100 + p, C, n(m), 100 + q_, n(m), X),
              W("c1", "%d%% of %d = %s" % (100 + p, C, n(m))), W("c2", "%d%% of %s = %d" % (100 + q_, n(m), X))),
            B("So in a chain of sales, each per cent is on that seller's own cost price. Work back one sale at a time."),
        ]
        note = "Yes! %s paid ₹%s, and %s paid ₹%d." % (names[1], n(m), names[0], C)
    else:
        C = rng.choice(range(100, 4001, 20))
        m = F(C) * (100 + p) / 100
        X = m * (100 - q_) / 100
        retry_unless(m.denominator == 1 and X.denominator == 1 and X != C)
        need(X == F(C) * (100 + p) * (100 - q_) / 10000, "chain forward two ways")
        q = "%s buys %s for ₹%d and sells it to %s at a profit of %d%%. %s sells it to %s at a loss of %d%%. How much does %s pay?" % (
            names[0], a_an(thing), C, names[1], p, names[1], names[2], q_, names[2])
        ans = rs(X)
        wrong = [(rs(m), "This is what %s paid. %s then sold it at a loss." % (names[1], names[1]))]
        net = F(C) * (100 + p - q_) / 100
        if clean(net) and net != X:
            wrong.append((rs(net), "This sets the two per cents against each other. The loss is on %s's price, not on ₹%d." % (names[1], C)))
        up = m * (100 + q_) / 100
        if clean(up):
            wrong.append((rs(up), "This adds the second per cent. %s sold at a loss, so it is taken away." % names[1]))
        wrong.append((rs(C), "This takes the profit and the loss as cancelling out. They are per cents of different amounts."))
        hints = [
            "Go forwards one sale at a time. First find what %s paid." % names[1],
            "%s paid ₹%d + %d%% of ₹%d. The loss is then %d%% of what %s paid." % (names[1], C, p, C, q_, names[1]),
            "A similar one: ₹100 sold at 10% profit is ₹110. Sold on at a 10% loss, ₹11 comes off, so the price is ₹99.",
        ]
        steps = [
            "%s pays %d + %d%% of %d = ₹%s." % (names[1], C, p, C, n(m)),
            "Loss = %d%% of %s = ₹%s." % (q_, n(m), n(m - X)),
            "%s pays %s − %s = ₹%s." % (names[2], n(m), n(m - X), n(X)),
            "So %s pays ₹%s." % (names[2], n(X)),
        ]
        say1, ops1, got1 = pct_work(p, C, "p", "profit")
        say2, ops2, got2 = pct_work(q_, int(m), "l", "loss") if m.denominator == 1 else (None, None, None)
        need(got1 == m - C and got2 == m - X, "chain routes")
        beats = [
            B("%s buys it for %d rupees and sells to %s at a profit of %d per cent. %s sells it to %s at a loss of %d per cent. What does %s pay?" % (
                names[0], C, names[1], p, names[1], names[2], q_, names[2]),
              W("q", "%s pays ₹%d. To %s at +%d%%." % (names[0], C, names[1], p), "given", True),
              W("q1", "%s to %s at a loss of %d%%." % (names[1], names[2], q_), "given", True), W("q2", "%s pays = ?" % names[2], label=True)),
            B("First sale. " + say1, *ops1),
            B("So %s pays %d plus %s, which is %s." % (names[1], C, n(m - C), n(m)), W("s1", "%d + %s = %s" % (C, n(m - C), n(m)))),
            B("Second sale: a loss of %d per cent. Of which price?" % q_,
              ask=ASK(["of ₹%s, what %s paid" % (n(m), names[1]), "of ₹%d, the first price" % C, "of what %s pays" % names[2]], 0,
                      "The loss is on the seller's own cost price. The seller now is %s, who paid %s rupees." % (names[1], n(m)), rot=k)),
            B(say2, *ops2),
            B("A loss is taken away. %s minus %s is %s." % (n(m), n(m - X), n(X)),
              W("s3", "%s − %s = %s" % (n(m), n(m - X), n(X))), W("ans", "%s pays %s" % (names[2], ans), "answer", True), MARK("ans", ans)),
            B("Notice: the profit of %d per cent and the loss of %d per cent do not cancel, because they are of different amounts." % (p, q_)),
            B("So in a chain of sales, each per cent is on that seller's own cost price. Go one sale at a time."),
        ]
        note = "Yes! %s pays ₹%s, and a %d%% loss on that leaves ₹%s." % (names[1], n(m), q_, n(X))
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("chain", C, p, q_, tpl))


MARKUPS = [(25, 20), (50, 20), (40, 25), (20, 10), (30, 10), (50, 10), (60, 25), (40, 10), (20, 5), (50, 30), (25, 12), (80, 25), (30, 20)]


def h_markup_discount(rng, k):
    tpl = "ab"[k % 2]
    thing, step = rng.choice(ITEMS)
    m, d = rng.choice(MARKUPS)
    C = rng.choice(range(step * 4, 6001, step))
    M = F(C) * (100 + m) / 100
    off = M * d / 100
    S = M - off
    retry_unless(M.denominator == 1 and off.denominator == 1 and S != C)
    M, off, S = int(M), int(off), int(S)
    pp = F((S - C) * 100, C)
    retry_unless(clean(pp, 1) and pp > 0)
    need(F(S) == F(C) * (100 + m) * (100 - d) / 10000, "mark-up and discount two ways")
    if tpl == "a":
        q = "A shopkeeper buys %s for ₹%d. He marks it %d%% above the cost price and then gives a discount of %d%%. What is his profit per cent?" % (a_an(thing), C, m, d)
        ans = pct(pp)
        wrong = []
        if m - d != pp:
            wrong.append((pct(m - d), "This takes the discount per cent straight from the mark-up per cent. The discount is on the marked price, which is bigger."))
        wrong.append((pct(m), "This leaves out the discount."))
        if S - C != pp:
            wrong.append((pct(S - C), "This is the profit in rupees, not the profit per cent."))
        on_m = F((S - C) * 100, M)
        if clean(on_m):
            wrong.append((pct(on_m), "This compares the profit with the marked price. The per cent is worked out on the cost price."))
        last = "So the profit is %s." % ans
    else:
        q = "A shopkeeper buys %s for ₹%d. He marks it %d%% above the cost price and then gives a discount of %d%%. For how much does he sell it?" % (a_an(thing), C, m, d)
        ans = rs(S)
        wrong = [(rs(M), "This is the marked price. The discount still has to come off.")]
        flat = F(C) * (100 + m - d) / 100
        if clean(flat):
            wrong.append((rs(flat), "This takes the discount per cent straight from the mark-up per cent. The discount is on the marked price."))
        on_c = F(C) * d / 100
        if clean(on_c):
            wrong.append((rs(M - on_c), "This works the discount out on the cost price. A discount is on the marked price."))
        wrong.append((rs(M - d), "This takes away the per cent as if it were rupees."))
        last = "So he sells it for ₹%d." % S
    hints = [
        "Go step by step: cost price, then marked price, then selling price.",
        "The marked price is ₹%d + %d%% of ₹%d. The discount is %d%% of that marked price." % (C, m, C, d),
        "A similar one: cost ₹200, marked 50% above at ₹300, then 20% off ₹300 is ₹60, so it sells for ₹240, a profit of ₹40, which is 20%.",
    ]
    steps = [
        "Mark-up = %d%% of %d = ₹%d; marked price = %d + %d = ₹%d." % (m, C, M - C, C, M - C, M),
        "Discount = %d%% of %d = ₹%d; selling price = %d − %d = ₹%d." % (d, M, off, M, off, S),
    ]
    if tpl == "a":
        steps.append("Profit = %d − %d = ₹%d; profit per cent = %d ÷ %d × 100 = %s." % (S, C, S - C, S - C, C, n(pp)))
    steps.append(last)
    say1, ops1, got1 = pct_work(m, C, "m", "mark-up")
    say2, ops2, got2 = pct_work(d, M, "d", "discount")
    need(got1 == M - C and got2 == off, "mark-up routes")
    beats = [
        B("It costs %d rupees. It is marked %d per cent above that, and then %d per cent is taken off. %s" % (
            C, m, d, "We want the profit per cent." if tpl == "a" else "What is it sold for?"),
          W("q", "Cost ₹%d. Marked up %d%%. Discount %d%%." % (C, m, d), "given", True),
          W("q2", "Profit = ? %" if tpl == "a" else "Selling price = ?", label=True)),
        B("Step one, the marked price. The mark-up is a per cent of the cost price. " + say1, *ops1),
        B("So the marked price is %d plus %d, which is %d." % (C, M - C, M), W("s1", "%d + %d = %d" % (C, M - C, M)), NOTE("s1", "= %d" % M, "marked price")),
        B("Step two, the discount of %d per cent. Of which price?" % d,
          ask=ASK(["of the marked price, ₹%d" % M, "of the cost price, ₹%d" % C, "of the mark-up, ₹%d" % (M - C)], 0,
                  "A discount is always taken off the price on the tag, the marked price. That is %d rupees." % M, rot=k)),
        B(say2, *ops2),
        B("So it sells for %d minus %d, which is %d." % (M, off, S), W("s2", "%d − %d = %d" % (M, off, S)), NOTE("s2", "= %d" % S, "selling price")),
    ]
    if tpl == "a":
        num, den = S - C, C
        g = __import__("math").gcd(num, den)
        frac_line = "%d/%d = %d/%d" % (num, den, num // g, den // g)
        if pp.denominator == 1 and 100 % (den // g) == 0:
            frac_line += " = %d/100" % int(pp)
        beats += [
            B("The profit is %d minus %d, which is %d rupees, on a cost price of %d." % (S, C, S - C, C),
              W("s3", "%d − %d = %d" % (S, C, S - C)), NOTE("s3", "= %d" % (S - C), "profit")),
            B("As a per cent of the cost price: %d out of %d." % (S - C, C),
              W("s4", frac_line if len(frac_line) <= 60 else "%d ÷ %d × 100 = %s" % (S - C, C, n(pp)))
              if pp.denominator == 1 and 100 % (den // g) == 0 else W("s4", "%d ÷ %d × 100 = %s" % (S - C, C, n(pp)))),
            B("So the profit is %s per cent." % n(pp), W("ans", "Profit = %s" % ans, "answer", True), MARK("ans", ans)),
        ]
    else:
        beats += [
            B("So he sells it for %d rupees." % S, W("ans", "Selling price = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Notice it is not %d minus %d per cent above the cost price. The discount came off a bigger amount, the marked price." % (m, d)),
        ]
    beats.append(B("So take it one price at a time: the mark-up is on the cost price, the discount on the marked price."))
    note = ("Yes! It is marked at ₹%d and sold for ₹%d, a profit of ₹%d on ₹%d, which is %s." % (M, S, S - C, C, ans)) if tpl == "a" else \
        ("Yes! It is marked at ₹%d, and %d%% off that leaves ₹%d." % (M, d, S))
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("mk", C, m, d, tpl))


def h_successive_discounts(rng, k):
    tpl = "ab"[k % 2]
    d1 = rng.choice([10, 20, 25, 30, 40])
    d2 = rng.choice([5, 10, 20, 25])
    if tpl == "a":
        thing, step = rng.choice(ITEMS)
        M = rng.choice(range(step * 4, 8001, step))
        a1 = F(M) * d1 / 100
        M1 = M - a1
        a2 = M1 * d2 / 100
        S = M1 - a2
        retry_unless(a1.denominator == 1 and a2.denominator == 1)
        a1, M1, a2, S = int(a1), int(M1), int(a2), int(S)
        need(F(S) == F(M) * (100 - d1) * (100 - d2) / 10000, "two discounts two ways")
        q = "%s is marked at ₹%d. The shop gives a discount of %d%% and then a further discount of %d%% on the reduced price. What is the final price?" % (
            cap(a_an(thing)), M, d1, d2)
        ans = rs(S)
        both = F(M) * (d1 + d2) / 100
        wrong = [(rs(M - both) if clean(both) else rs(M - d1 - d2), "This adds the two discounts into one. The second discount is on the reduced price, which is smaller."),
                 (rs(M1), "This is the price after the first discount only."),
                 (rs(M - d1 - d2), "This takes away the per cents as if they were rupees."),
                 (rs(M - a2), "This takes only the second discount off the marked price.")]
        hints = [
            "Take the discounts one at a time. The second one is on the price after the first.",
            "After the first discount the price is ₹%d − %d%% of ₹%d. Then take %d%% of that new price." % (M, d1, M, d2),
            "A similar one: ₹500 with 20% off is ₹400; a further 10% off ₹400 is ₹40 off, so ₹360.",
        ]
        steps = [
            "First discount = %d%% of %d = ₹%d; price = %d − %d = ₹%d." % (d1, M, a1, M, a1, M1),
            "Second discount = %d%% of %d = ₹%d; price = %d − %d = ₹%d." % (d2, M1, a2, M1, a2, S),
            "So the final price is ₹%d." % S,
        ]
        say1, ops1, _ = pct_work(d1, M, "a", "first discount")
        say2, ops2, _ = pct_work(d2, M1, "b", "second discount")
        beats = [
            B("The tag says %d rupees. First %d per cent comes off, then another %d per cent comes off the new price. What is paid?" % (M, d1, d2),
              W("q", "Marked ₹%d. Discounts %d%%, then %d%%." % (M, d1, d2), "given", True), W("q2", "Final price = ?", label=True)),
            B("Can we just take %d per cent off in one go?" % (d1 + d2),
              W("l0", "%d + %d = %d" % (d1, d2, d1 + d2)),
              ask=ASK(["no: the second is on the reduced price", "yes: the per cents add up", "yes: but on the reduced price"], 0,
                      "The second discount is worked out on the price after the first discount. That is a smaller amount, so the two do not simply add.", rot=k)),
            B("One at a time, then. " + say1, *ops1),
            B("%d minus %d is %d. That is the price after the first discount." % (M, a1, M1), W("s1", "%d − %d = %d" % (M, a1, M1)), NOTE("s1", "= %d" % M1, "reduced price")),
            B("Now the second discount, on %d. " % M1 + say2, *ops2),
            B("%d minus %d is %d. So the final price is %d rupees." % (M1, a2, S, S),
              W("s2", "%d − %d = %d" % (M1, a2, S)), W("ans", "Final price = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Check: altogether %d plus %d, which is %d rupees, came off. That is less than %d per cent of %d." % (a1, a2, a1 + a2, d1 + d2, M),
              W("c1", "%d + %d = %d" % (a1, a2, a1 + a2))),
            B("So with two discounts, take the second one off the reduced price, not the marked price."),
        ]
        note = "Yes! After %d%% off the price is ₹%d, and %d%% off that leaves ₹%d." % (d1, M1, d2, S)
        key = ("sd", M, d1, d2)
    else:
        single = F(d1 + d2) - F(d1 * d2, 100)
        retry_unless(clean(single, 1))
        rest1 = 100 - d1
        a2 = F(rest1 * d2, 100)
        need(F(100) - (100 - d1) * F(100 - d2, 100) == single, "single discount two ways")
        q = "Two successive discounts of %d%% and %d%% are the same as a single discount of how much?" % (d1, d2)
        ans = pct(single)
        wrong = [(pct(d1 + d2), "This adds the two discounts. The second one is on a reduced price, so together they take off less."),
                 (pct(F(d1 + d2, 2)), "This averages the two discounts."),
                 (pct(F(d1 * d2, 100)), "This is only the part lost because the second discount is on a smaller price."),
                 (pct(100 - single), "This is the price paid as a per cent of the marked price, not the discount.")]
        hints = [
            "Try it on a marked price of ₹100: take the first discount, then the second on what is left.",
            "After %d%% off, ₹100 becomes ₹%d. Then take %d%% of ₹%d off that." % (d1, rest1, d2, rest1),
            "A similar one: 10% and then 10% on ₹100: ₹100 becomes ₹90, then ₹81. ₹19 came off, a single discount of 19%.",
        ]
        steps = [
            "On ₹100: after %d%% off, the price is ₹%d." % (d1, rest1),
            "%d%% of %d = ₹%s; the price becomes %d − %s = ₹%s." % (d2, rest1, n(a2), rest1, n(a2), n(rest1 - a2)),
            "Total taken off = 100 − %s = ₹%s, which is %s of ₹100." % (n(rest1 - a2), n(single), ans),
            "So the single discount is %s." % ans,
        ]
        beats = [
            B("First %d per cent comes off, then %d per cent of the new price. What single per cent does the same?" % (d1, d2),
              W("q", "Discounts %d%%, then %d%%." % (d1, d2), "given", True), W("q2", "Single discount = ? %", label=True)),
            B("A handy trick: try it on a price of 100 rupees, so the rupees taken off are the per cent.",
              W("l1", "Marked price = ₹100", label=True)),
            B("The first discount takes %d off, leaving %d." % (d1, rest1), W("s1", "100 − %d = %d" % (d1, rest1))),
            B("The second discount is %d per cent of which amount?" % d2,
              ask=ASK(["of ₹%d, the reduced price" % rest1, "of ₹100, the marked price", "of ₹%d, the first discount" % d1], 0,
                      "The second discount is on the price after the first one, which is %d rupees." % rest1, rot=k)),
            B("%d per cent of %d is %s." % (d2, rest1, n(a2)), W("s2", "%d%% of %d = %s" % (d2, rest1, n(a2)))),
            B("So the price ends at %d minus %s, which is %s." % (rest1, n(a2), n(rest1 - a2)), W("s3", "%d − %s = %s" % (rest1, n(a2), n(rest1 - a2)))),
            B("From 100 down to %s: %s rupees came off in all, out of 100. That is %s per cent." % (n(rest1 - a2), n(single), n(single)),
              W("s4", "100 − %s = %s" % (n(rest1 - a2), n(single))), W("ans", "Single discount = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Notice it is less than %d plus %d. The second discount is taken from a smaller price." % (d1, d2)),
            B("So to combine discounts, try them on 100 rupees one after the other."),
        ]
        note = "Yes! On ₹100 the price falls to ₹%d and then to ₹%s, so %s comes off." % (rest1, n(rest1 - a2), ans)
        key = ("sds", d1, d2)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=key)


def h_part_sold(rng, k):
    tpl = "ab"[k % 2]
    goods = rng.choice(["boxes of sweets", "sarees", "shirts", "bags of rice", "lamps", "umbrellas"])
    N = rng.choice(range(20, 121, 10))
    c = rng.choice(range(20, 501, 5))
    kk = rng.choice(range(5, N - 4, 5))
    p = rng.choice([10, 20, 25, 30, 40])
    q_ = rng.choice([5, 10, 20, 25])
    cost1, cost2 = kk * c, (N - kk) * c
    g1 = F(cost1) * p / 100
    if tpl == "a":
        g2 = -F(cost2) * q_ / 100
    else:
        g2 = F(cost2) * q_ / 100
    retry_unless(g1.denominator == 1 and g2.denominator == 1)
    net = g1 + g2
    retry_unless(net != 0)
    need(net == F(c) * (kk * p + (N - kk) * (q_ if tpl == "b" else -q_)) / 100, "part sold two ways")
    total = N * c
    if tpl == "a":
        q = "A trader buys %d %s at ₹%d each. He sells %d of them at a profit of %d%% and the rest at a loss of %d%%. What is his overall profit or loss?" % (
            N, goods, c, kk, p, q_)
        kind = "Profit" if net > 0 else "Loss"
        other = "Loss" if net > 0 else "Profit"
        ans = "%s of ₹%s" % (kind, n(abs(net)))
        wrong = [("%s of ₹%s" % (other, n(abs(net))), "This swaps profit and loss. Compare the profit on one part with the loss on the other.")]
        flat = F(total) * (p - q_) / 100
        if clean(flat) and abs(flat) != abs(net):
            wrong.append(("%s of ₹%s" % ("Profit" if flat > 0 else "Loss", n(abs(flat))), "This sets the per cents against each other on the whole cost. They are on different numbers of %s." % goods))
        wrong.append(("%s of ₹%s" % (kind, n(g1 + abs(g2))), "This adds the profit and the loss. One is set against the other."))
        wrong.append(("Profit of ₹%s" % n(g1), "This is only the profit on the first part. The rest were sold at a loss."))
        mid = "The loss on the rest is %d%% of %d × %d." % (q_, N - kk, c)
        last = "So there is a %s of ₹%s." % (kind.lower(), n(abs(net)))
    else:
        pp = F(net * 100, total)
        retry_unless(clean(pp, 1))
        q = "A trader buys %d %s at ₹%d each. He sells %d of them at a profit of %d%% and the rest at a profit of %d%%. What is his profit per cent on the whole?" % (
            N, goods, c, kk, p, q_)
        ans = pct(pp)
        wrong = []
        avg = F(p + q_, 2)
        if avg != pp:
            wrong.append((pct(avg), "This averages the two per cents. More %s were sold at one of them, so it is not halfway." % goods))
        wrong.append((pct(p + q_), "This adds the two per cents."))
        if clean(net) and net != pp:
            wrong.append((pct(net), "This is the profit in rupees, not the profit per cent."))
        wrong.append((pct(max(p, q_)), "This uses only the bigger per cent."))
        mid = "The profit on the rest is %d%% of %d × %d." % (q_, N - kk, c)
        last = "So the profit on the whole is %s." % ans
    hints = [
        "Split the %s into two parts and work out the profit or loss on each part separately." % goods,
        "The first part cost %d × ₹%d. %s" % (kk, c, mid),
        "A similar one: 10 things at ₹50 each; 4 sold at 10% profit gain ₹20, and 6 sold at 10% loss lose ₹30. Overall a loss of ₹10.",
    ]
    steps = [
        "First part: %d × %d = ₹%d; %d%% of %d = ₹%s profit." % (kk, c, cost1, p, cost1, n(g1)),
        "Rest: %d × %d = ₹%d; %d%% of %d = ₹%s %s." % (N - kk, c, cost2, q_, cost2, n(abs(g2)), "loss" if tpl == "a" else "profit"),
    ]
    if tpl == "a":
        steps.append("Overall: %s − %s = ₹%s." % (n(max(g1, -g2)), n(min(g1, -g2)), n(abs(net))))
    else:
        steps.append("Total profit = %s + %s = ₹%s on a cost of %d × %d = ₹%d, which is %s." % (n(g1), n(g2), n(net), N, c, total, ans))
    steps.append(last)
    say1, ops1, _ = pct_work(p, cost1, "a", "profit")
    say2, ops2, _ = pct_work(q_, cost2, "b", "loss" if tpl == "a" else "profit")
    beats = [
        B("%d %s at %d rupees each. %d are sold at a profit of %d per cent, and the rest at a %s of %d per cent." % (
            N, goods, c, kk, p, "loss" if tpl == "a" else "profit", q_),
          W("q", "%d at ₹%d each. %d at +%d%%, rest at %s%d%%." % (N, c, kk, p, "−" if tpl == "a" else "+", q_), "given", True),
          W("q2", "Overall profit or loss = ?" if tpl == "a" else "Profit on the whole = ? %", label=True)),
        B("The two per cents are on different amounts. So what do we do first?",
          ask=ASK(["find each part's cost", "%s the two per cents" % ("subtract" if tpl == "a" else "add"), "average the two per cents"], 0,
                  "Each per cent is of its own part's cost price, so the parts must be worked out separately.", rot=k)),
        B("The first part: %d times %d is %d rupees." % (kk, c, cost1), W("s1", "%d × %d = %d" % (kk, c, cost1))),
        B(say1, *ops1),
        B("The rest: %d minus %d is %d of them, and %d times %d is %d rupees." % (N, kk, N - kk, N - kk, c, cost2),
          W("s2", "%d − %d = %d" % (N, kk, N - kk)), W("s3", "%d × %d = %d" % (N - kk, c, cost2))),
        B(say2, *ops2),
    ]
    if tpl == "a":
        big, small = max(g1, -g2), min(g1, -g2)
        beats += [
            B("A profit of %s against a loss of %s. The %s is bigger, by %s minus %s, which is %s." % (n(g1), n(-g2), kind.lower(), n(big), n(small), n(big - small)),
              W("s4", "%s − %s = %s" % (n(big), n(small), n(big - small))), W("ans", "%s of ₹%s" % (kind, n(abs(net))), "answer", True), MARK("ans", "₹%s" % n(abs(net)))),
            B("Check: all %d cost %d times %d, which is %d rupees, and %s the %s gives what they were sold for." % (N, N, c, total, "adding" if net > 0 else "taking away", kind.lower()),
              W("c1", "%d × %d = %d" % (N, c, total))),
        ]
    else:
        num, den = net, total
        beats += [
            B("The whole profit is %s plus %s, which is %s." % (n(g1), n(g2), n(net)), W("s4", "%s + %s = %s" % (n(g1), n(g2), n(net)))),
            B("All %d cost %d times %d, which is %d rupees. The profit per cent is on this whole cost." % (N, N, c, total), W("s5", "%d × %d = %d" % (N, c, total))),
            B("%s out of %d, as a per cent, is %s." % (n(net), total, n(pp)),
              W("s6", "%s ÷ %d × 100 = %s" % (n(num), den, n(pp))), W("ans", "Profit = %s" % ans, "answer", True), MARK("ans", ans)),
        ]
    beats.append(B("So when parts are sold at different per cents, work out each part in rupees, then combine."))
    note = ("Yes! A profit of ₹%s against a loss of ₹%s leaves a %s of ₹%s." % (n(g1), n(-g2), kind.lower(), n(abs(net)))) if tpl == "a" else \
        ("Yes! The profit is ₹%s on a cost of ₹%d, which is %s." % (n(net), total, ans))
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("part", N, c, kk, p, q_, tpl))


def h_same_sp(rng, k):
    tpl = "ab"[k % 2]
    pair = rng.choice([("two bicycles", "bicycle"), ("two watches", "watch"), ("two radios", "radio"), ("two mobile phones", "phone"), ("two fans", "fan")])
    p = rng.choice([10, 20, 25])
    S = rng.choice(range(60, 6001, 60))
    c1 = F(S) * 100 / (100 + p)
    c2 = F(S) * 100 / (100 - p)
    retry_unless(c1.denominator == 1 and c2.denominator == 1)
    c1, c2 = int(c1), int(c2)
    loss = c1 + c2 - 2 * S
    need(F(loss) == F(c1 + c2) * p * p / 10000 and loss > 0, "same selling price two ways")
    name, he, his, him = person(rng)
    story = "%s sells %s for ₹%d each. On one %s gains %d%% and on the other %s loses %d%%." % (name, pair[0], S, he, p, he, p)
    if tpl == "a":
        q = story + " What is %s overall profit or loss?" % his
        ans = "Loss of ₹%d" % loss
        wrong = [("No profit, no loss", "This takes the gain and the loss as cancelling out. They are per cents of different cost prices."),
                 ("Profit of ₹%d" % loss, "This swaps profit and loss. The loss is on the bigger cost price."),
                 ("Loss of ₹%s" % n(F(2 * S) * p / 100), "This works the per cents out on the selling prices. They are per cents of the cost prices.")]
        last = "So there is a loss of ₹%d." % loss
    else:
        q = story + " What did the %s cost %s altogether?" % (pair[0].replace("two ", ""), him)
        ans = rs(c1 + c2)
        sp_way = F(S) * p / 100
        wrong = [(rs(2 * S), "This takes the gain and the loss as cancelling out. They are per cents of different cost prices.")]
        if clean(sp_way):
            wrong.append((rs(c1 + S + sp_way), "This finds the second cost price by adding %d%% of the selling price. The per cent is of the cost price, not the selling price." % p))
        wrong.append((rs(2 * c1), "This uses the first cost price for both. The one sold at a loss cost more."))
        wrong.append((rs(c2), "This is the cost of only one of them."))
        last = "So they cost ₹%d altogether." % (c1 + c2)
    up, down = 100 + p, 100 - p
    hints = [
        "Find the cost price of each one separately. The same selling price means different cost prices.",
        "For the one sold at a gain, ₹%d is %d%% of its cost price. For the other, ₹%d is %d%% of its cost price." % (S, up, S, down),
        "A similar one: two things sold for ₹120 each, one at 20% gain (cost ₹100) and one at 20% loss (cost ₹150). They cost ₹250 and sold for ₹240: a loss of ₹10.",
    ]
    steps = [
        "Gain: %d is %d%% of the cost, so cost = %d × 100 ÷ %d = ₹%d." % (S, up, S, up, c1),
        "Loss: %d is %d%% of the cost, so cost = %d × 100 ÷ %d = ₹%d." % (S, down, S, down, c2),
    ]
    if tpl == "a":
        steps.append("Cost = %d + %d = ₹%d; sold for %d + %d = ₹%d; loss = ₹%d." % (c1, c2, c1 + c2, S, S, 2 * S, loss))
    else:
        steps.append("Together = %d + %d = ₹%d." % (c1, c2, c1 + c2))
    steps.append(last)
    beats = [
        B("Two things are each sold for %d rupees. One gives a gain of %d per cent and the other a loss of %d per cent." % (S, p, p),
          W("q", "Each sold for ₹%d. One +%d%%, one −%d%%." % (S, p, p), "given", True),
          W("q2", "Overall profit or loss = ?" if tpl == "a" else "Total cost price = ?", label=True)),
        B("Do the gain and the loss cancel out?",
          ask=ASK(["no: they are of different cost prices", "yes: both are %d per cent" % p, "yes: both sold for ₹%d" % S], 0,
                  "Each per cent is of that thing's own cost price, and the two cost prices are different. So we must find each one.", rot=k)),
    ]
    # Equal pieces of the per cent when the pieces come out whole (the bar board draws them): at 20%,
    # the cost price is 5 pieces, the gain makes 6 and the loss 4. Else one per cent first.
    kp = PIECES[p]
    one1, one2 = F(S, kp + 1), F(S, kp - 1)
    if one1.denominator == 1 and one2.denominator == 1:
        need(kp * one1 == c1 and kp * one2 == c2, "same selling price by pieces")
        beats += [
            B("Call each cost price 100 per cent, and cut it into %d equal pieces of %d per cent." % (kp, p),
              W("w", "%d × %d%% = 100%%" % (kp, p))),
            B("The first was sold at a gain, so %d rupees is one piece more than its cost price: %d pieces. One piece is %d divided by %d, which is %s." % (S, kp + 1, S, kp + 1, n(one1)),
              W("s1", "%d ÷ %d = %s" % (S, kp + 1, n(one1))), NOTE("s1", "= %s" % n(one1), "one piece: %d%%" % p)),
            B("Its cost price is %d pieces. %d times %s is %d." % (kp, kp, n(one1), c1),
              W("s2", "%d × %s = %d" % (kp, n(one1), c1)), NOTE("s2", "= %d" % c1, "cost price")),
            B("The second was sold at a loss, so %d rupees is one piece less than its cost price: %d pieces. One piece is %d divided by %d, which is %s." % (S, kp - 1, S, kp - 1, n(one2)),
              W("s3", "%d ÷ %d = %s" % (S, kp - 1, n(one2)))),
            B("Its cost price is %d pieces. %d times %s is %d." % (kp, kp, n(one2), c2),
              W("s4", "%d × %s = %d" % (kp, n(one2), c2)), NOTE("s4", "= %d" % c2, "cost price")),
        ]
    else:
        beats += [
            B("The first: %d rupees is %d per cent of its cost price. One per cent is %d divided by %d." % (S, up, S, up),
              W("s1", "%d ÷ %d = %s" % (S, up, n(F(S, up)))), W("s2", "%s × 100 = %d" % (n(F(S, up)), c1)), NOTE("s2", "= %d" % c1, "cost price")),
            B("The second: %d rupees is only %d per cent of its cost price. One per cent is %d divided by %d." % (S, down, S, down),
              W("s3", "%d ÷ %d = %s" % (S, down, n(F(S, down)))), W("s4", "%s × 100 = %d" % (n(F(S, down)), c2)), NOTE("s4", "= %d" % c2, "cost price")),
        ]
    beats.append(B("Together they cost %d plus %d, which is %d." % (c1, c2, c1 + c2), W("s5", "%d + %d = %d" % (c1, c2, c1 + c2))))
    if tpl == "a":
        beats += [
            B("They were sold for %d plus %d, which is %d. That is less than they cost, so it is a loss of %d minus %d, which is %d." % (S, S, 2 * S, c1 + c2, 2 * S, loss),
              W("s6", "%d + %d = %d" % (S, S, 2 * S)), W("s7", "%d − %d = %d" % (c1 + c2, 2 * S, loss)),
              W("ans", "Loss of ₹%d" % loss, "answer", True), MARK("ans", "₹%d" % loss)),
            B("The loss is bigger because it is a per cent of the bigger cost price, %d." % c2),
        ]
    else:
        beats += [
            B("So the two cost %d rupees altogether." % (c1 + c2), W("ans", "Total cost price = %s" % ans, "answer", True), MARK("ans", ans)),
            B("Check: %d per cent of %d is %d, and %d plus %d is %d." % (p, c1, S - c1, c1, S - c1, S), W("c1", "%d%% of %d = %d" % (p, c1, S - c1)), W("c2", "%d + %d = %d" % (c1, S - c1, S))),
        ]
    beats.append(B("So the same selling price with the same per cent gain and loss never cancels. Find each cost price first."))
    note = ("Yes! They cost ₹%d and ₹%d, ₹%d in all, and sold for ₹%d: a loss of ₹%d." % (c1, c2, c1 + c2, 2 * S, loss)) if tpl == "a" else \
        ("Yes! One cost ₹%d and the other ₹%d, so ₹%d altogether." % (c1, c2, c1 + c2))
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("same", S, p, tpl))


COUNT_PAIRS = [(12, 10), (15, 12), (11, 10), (18, 15), (20, 16), (22, 20), (30, 25), (13, 10), (14, 10), (21, 20), (24, 20), (25, 20), (9, 6), (10, 8), (16, 12), (27, 18)]


def h_count_for_count(rng, k):
    tpl = "ab"[k % 2]
    big, small = rng.choice(COUNT_PAIRS)
    goods = rng.choice(["pens", "notebooks", "pencil boxes", "toys", "bangles", "mangoes"])
    diff = big - small
    if tpl == "a":
        p = F(diff * 100, small)
        retry_unless(clean(p, 1))
        q = "A shopkeeper finds that the cost price of %d %s is equal to the selling price of %d %s. What is his profit per cent?" % (big, goods, small, goods)
        base, word = small, "profit"
    else:
        p = F(diff * 100, big)
        retry_unless(clean(p, 1))
        q = "A shopkeeper finds that the selling price of %d %s is equal to the cost price of %d %s. What is his loss per cent?" % (big, goods, small, goods)
        base, word = big, "loss"
    ans = pct(p)
    other = F(diff * 100, big if tpl == "a" else small)
    wrong = []
    if clean(other) and other != p:
        wrong.append((pct(other), "This compares with the other number of %s. The per cent is on the cost price of the %s sold." % (goods, goods)))
    if diff != p:
        wrong.append((pct(diff), "This is the number of extra %s, not a per cent." % goods))
    for v in (F(small * 100, big), F(big * 100, small)):
        if clean(v):
            wrong.append((pct(v), "This compares the two numbers of %s. Find what is gained or lost first." % goods))
    hints = [
        "Think about selling %d %s. What do they cost, and what do they sell for, in terms of the cost of one?" % (small if tpl == "a" else big, goods),
        ("Selling %d %s brings in the cost price of %d. So on %d %s the gain is the cost price of %d − %d %s." % (small, goods, big, small, goods, big, small, goods)) if tpl == "a" else
        ("Selling %d %s brings in only the cost price of %d. So on %d %s the loss is the cost price of %d − %d %s." % (big, goods, small, big, goods, big, small, goods)),
        "A similar one: if the cost price of 6 pens equals the selling price of 5, then on 5 pens the gain is the cost of 1 pen, 1 out of 5, which is 20%.",
    ]
    if tpl == "a":
        steps = [
            "On %d %s: cost = cost of %d; money in = cost of %d." % (small, goods, small, big),
            "Profit = cost of %d − %d = %d %s." % (big, small, diff, goods),
            "Profit per cent = %d ÷ %d × 100 = %s." % (diff, small, n(p)),
            "So the profit is %s." % ans,
        ]
    else:
        steps = [
            "On %d %s: cost = cost of %d; money in = cost of %d." % (big, goods, big, small),
            "Loss = cost of %d − %d = %d %s." % (big, small, diff, goods),
            "Loss per cent = %d ÷ %d × 100 = %s." % (diff, big, n(p)),
            "So the loss is %s." % ans,
        ]
    g = __import__("math").gcd(diff, base)
    red = "%d/%d" % (diff // g, base // g)
    chain = "%d/%d = %s" % (diff, base, red) if g > 1 else "%d/%d" % (diff, base)
    if p.denominator == 1 and 100 % (base // g) == 0:
        chain += " = %d/100" % int(p)
        last_w = W("s3", chain)
    else:
        last_w = W("s3", "%d ÷ %d × 100 = %s" % (diff, base, n(p)))
    sold = small if tpl == "a" else big
    beats = [
        B(("The cost price of %d %s is the same as the selling price of %d. We want the profit per cent." % (big, goods, small)) if tpl == "a" else
          ("The selling price of %d %s is the same as the cost price of %d. We want the loss per cent." % (big, goods, small)),
          W("q", ("Cost of %d = money for selling %d" % (big, small)) if tpl == "a" else ("Money for selling %d = cost of %d" % (big, small)), "given", True),
          W("q2", "%s = ? %%" % cap(word), label=True)),
        B("No prices are given, so count in the cost of one. Think about selling %d %s. What do they cost?" % (sold, goods),
          ask=ASK(["the cost of %d" % sold, "the cost of %d" % (big if tpl == "a" else small), "nothing"], 0,
                  "Each one costs the cost of one, so %d of them cost the cost of %d." % (sold, sold), rot=k)),
        B("And selling those %d brings in the cost of %d. So the %s is the cost of %d minus %d, which is %d of them." % (sold, big if tpl == "a" else small, word, big, small, diff),
          W("s1", "%d − %d = %d" % (big, small, diff)), NOTE("s1", "= %d" % diff, word)),
        B("The %s per cent is on the cost price. Out of what?" % word,
          ask=ASK(["out of %d, what the %d sold cost" % (sold, sold), "out of %d" % (small if tpl == "b" else big), "out of 100"], 0,
                  "We sold %d, so the cost price is the cost of %d. The %s is compared with that." % (sold, sold, word), rot=k + 1)),
        B("So %d out of %d. As a per cent, that is %s." % (diff, base, n(p)), last_w),
        B("The %s is %s per cent." % (word, n(p)), W("ans", "%s = %s" % (cap(word), ans), "answer", True), MARK("ans", ans)),
        B("Check with the cost of one as 1 rupee: %d %s cost %d, and bring in %d. The %s is %d out of %d." % (
            sold, goods, sold, big if tpl == "a" else small, word, diff, base)),
        B("So when no prices are given, count everything in the cost of one, and take the per cent on the cost of what was sold."),
    ]
    note = "Yes! On %d %s the %s is the cost of %d, which is %s." % (sold, goods, word, diff, ans)
    return tpl, item(q=q, ans=ans, ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("cc", big, small, tpl))


# (type id, difficulty, how many, function)
TYPES = [
    ("profit-loss-percent", "Medium", 8, m_pct_from_prices),
    ("selling-price-from-percent", "Medium", 8, m_sp_from_pct),
    ("cost-price-from-selling-price", "Medium", 7, m_cp_from_sp),
    ("dozens", "Medium", 7, m_dozens),
    ("two-articles-same-cost", "Medium", 7, m_two_items),
    ("discount", "Medium", 8, m_discount),
    ("overheads", "Medium", 7, m_overheads),
    ("rate-per-group", "Medium", 8, m_rate_groups),
    ("re-price-for-new-percent", "Hard", 5, h_reprice),
    ("two-prices-gap", "Hard", 5, h_two_prices),
    ("chain-of-sales", "Hard", 5, h_chain),
    ("mark-up-and-discount", "Hard", 5, h_markup_discount),
    ("successive-discounts", "Hard", 5, h_successive_discounts),
    ("part-sold", "Hard", 5, h_part_sold),
    ("same-selling-price", "Hard", 5, h_same_sp),
    ("count-for-count", "Hard", 5, h_count_for_count),
]

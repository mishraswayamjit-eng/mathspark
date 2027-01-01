"""Grade 4 Fractions: new exam-style questions (writer A, Release 4.1).

Question types (modelled on the kinds the real papers ask, not their text or numbers):
  add_unlike      add two fractions with different denominators
  sub_unlike      subtract two fractions with different denominators
  compare_two     which of two close fractions is greater
  order_list      the smallest or greatest of four fractions (same tops, one piece short, against a half, common bottom)
  missing_equiv   the missing top of an equivalent fraction (5/7 = ?/35)
  mixed_star      ★/19 = 6 15/19: the missing top
  to_mixed        an improper fraction as a mixed number
  fraction_of     a fraction of a number of things; what is left after giving a fraction away
  lowest_terms    a fraction with big numbers in its lowest terms
  time_fraction   hours of a day or minutes of an hour as a fraction
"""
from fractions import Fraction as F

import lib
from lib import ANS, ASK, B, CIRC, FIG, GIVEN, GIVENM, LB, Q, W, frac, gcd, lcm, mixed, pick, similar
from lib import slip as nslip

TOPIC = "gr4_fractions"

_sv = lib._notes.side_value   # the value of a written calculation, read as the notes checker reads it


def fsum(made, note, text, mid=None):
    """A wrong option that is a fraction, from a named slip, as (option text, note).

    made  the slip's arithmetic, e.g. "(2 + 1)/(5 + 3)"; text  the option as printed ("3/8");
    mid   an optional unsimplified result written in between ("6/24"). "{sum}" in the note becomes
    "made = mid = text"; the value of `made` must be the option's value."""
    v = _sv(made)
    assert v is not None and v == _sv(text), (made, text)
    assert note.count("{sum}") == 1, note
    s = made + (" = %s" % mid if mid else "") + " = " + text
    return text, note.replace("{sum}", s)


def mid_(n, d):
    """'n/d' when it is not how fs prints n/d (so it is worth writing before the simplified form)."""
    t = "%d/%d" % (n, d)
    return t if t != frac(F(n, d)) else None


def fv(text):
    """The value of an option text: '3/4', '1 5/12', '7' or words (None)."""
    t = text.strip()
    try:
        if " " in t:
            w, r = t.split(" ")
            return int(w) + F(r)
        return F(t)
    except (ValueError, ZeroDivisionError):
        return None


def distinct(key_text, cands, k=3):
    """Three wrong choices whose values differ from the key and from each other."""
    kv = fv(key_text)
    out, vals = [], {kv}
    for t, note in cands:
        if t is None or note is None:
            continue
        v = fv(t)
        if v is not None and (v in vals or v <= 0):
            continue
        if t in [x for x, _ in out] or t == key_text:
            continue
        out.append((t, note))
        if v is not None:
            vals.add(v)
    assert len(out) >= k, (key_text, cands)
    return out[:k]


def bars(*fr, labels=None):
    out = []
    for i, x in enumerate(fr):
        n, d = x
        out.append({"parts": d, "shaded": n, "label": labels[i] if labels else "%d/%d" % (n, d)})
    return FIG("fig", {"kind": "fractionBars", "bars": out})


def fs(x):
    """Fraction as printed: lowest terms, improper if above 1."""
    return frac(F(x))


def say_f(n, d):
    return "%d over %d" % (n, d)


# ── add_unlike / sub_unlike ─────────────────────────────────────────────────

def add_sub(a, b, c, d, op, diff):
    x, y = F(a, b), F(c, d)
    assert x.denominator == b and y.denominator == d and b != d
    ans = x + y if op == "+" else x - y
    assert ans > 0
    L = lcm(b, d)
    ka, kc = L // b, L // d
    A, C = a * ka, c * kc
    S = A + C if op == "+" else A - C
    assert F(S, L) == ans
    g = gcd(S, L)
    p, q = S // g, L // g
    key = "as%d_%d_%d_%d%s" % (a, b, c, d, op)
    qtype = "add_unlike" if op == "+" else "sub_unlike"
    expr = "%d/%d %s %d/%d" % (a, b, op, c, d)
    text = pick(key, ["%s = ?" % expr, "Simplify: %s" % expr, "What is %s?" % expr])
    word = "plus" if op == "+" else "take away"
    cands = []
    if op == "+":
        cands.append(fsum("(%d + %d)/(%d + %d)" % (a, c, b, d), "This adds the tops and adds the bottoms: {sum}. First give both fractions the same bottom number.",
                          fs(F(a + c, b + d)), mid_(a + c, b + d)))
        if kc != 1:
            cands.append(fsum("%d/%d + %d/%d" % (A, L, c, L), "This leaves the top of %d/%d as %d: {sum}. But %d/%d is %d/%d." % (c, d, c, c, d, C, L),
                              fs(F(A + c, L)), mid_(A + c, L)))
        if ka != 1:
            cands.append(fsum("%d/%d + %d/%d" % (a, L, C, L), "This leaves the top of %d/%d as %d: {sum}. But %d/%d is %d/%d." % (a, b, a, a, b, A, L),
                              fs(F(a + C, L)), mid_(a + C, L)))
        cands.append(fsum("%d/%d + %d/%d" % (a, L, c, L), "This puts the tops over %d without changing them: {sum}. Each top must be multiplied like its bottom." % L,
                          fs(F(a + c, L)), mid_(a + c, L)))
        cands.append(fsum("%d/%d × %d/%d" % (a, b, c, d), "This multiplies the fractions: {sum}. The sign says add.", fs(F(a * c, b * d)), mid_(a * c, b * d)))
    else:
        if a > c and b > d:
            cands.append(fsum("(%d − %d)/(%d − %d)" % (a, c, b, d), "This takes away the tops and takes away the bottoms: {sum}. First give both fractions the same bottom number.",
                              fs(F(a - c, b - d)), mid_(a - c, b - d)))
        if A > c and kc != 1:
            cands.append(fsum("%d/%d − %d/%d" % (A, L, c, L), "This leaves the top of %d/%d as %d: {sum}. But %d/%d is %d/%d." % (c, d, c, c, d, C, L),
                              fs(F(A - c, L)), mid_(A - c, L)))
        cands.append(fsum("%d/%d + %d/%d" % (a, b, c, d), "This adds: {sum}. The sign says take away.", fs(F(A + C, L)), mid_(A + C, L)))
        if a > c:
            cands.append(fsum("%d/%d − %d/%d" % (a, L, c, L), "This takes the tops away without changing them: {sum}. Each top must be multiplied like its bottom.",
                              fs(F(a - c, L)), mid_(a - c, L)))
    wrong = distinct(fs(ans), cands)
    hints = [
        "Fractions can be %s only when their bottoms match." % ("added" if op == "+" else "subtracted"),
        "Find a number both %d and %d go into, change both fractions, then %s the tops." % (b, d, "add" if op == "+" else "subtract"),
        similar([p, q], "A similar one: 1/4 + 1/6 = 3/12 + 2/12 = 5/12.", "A similar one: 2/5 + 1/4 = 8/20 + 5/20 = 13/20.", "A similar one: 1/6 + 2/9 = 3/18 + 4/18 = 7/18.") if op == "+" else
        similar([p, q], "A similar one: 3/4 − 1/6 = 9/12 − 2/12 = 7/12.", "A similar one: 4/5 − 1/4 = 16/20 − 5/20 = 11/20.", "A similar one: 5/6 − 2/9 = 15/18 − 4/18 = 11/18."),
    ]
    steps = [("Both %d and %d go into %d." % (b, d, L), ""),
             ("%d/%d = %d/%d and %d/%d = %d/%d." % (a, b, A, L, c, d, C, L), ""),
             ("%d/%d %s %d/%d = %d/%d%s." % (A, L, op, C, L, S, L, (" = %s" % fs(ans)) if g > 1 else ""), "")]
    beats = [B("Here is our sum. %s, %s %s." % (say_f(a, b), word, say_f(c, d)), GIVENM("l1", "%s = ?" % expr))]
    if op == "+":
        beats.append(ASK(key, "Look at the two bars. Can we add these straight away?", "No, the pieces are different sizes", ["Yes, add tops and add bottoms"],
                         "Look at the bars. The pieces are not the same size. We can only add pieces that are the same size.",
                         bars((a, b), (c, d))))
    else:
        beats.append(ASK(key, "Look at the two bars. Can we take one from the other straight away?", "No, the pieces are different sizes", ["Yes, subtract tops and bottoms"],
                         "The pieces are not the same size. We can only take away pieces that are the same size.", bars((a, b), (c, d))))
    lines = []
    if ka != 1:
        lines.append(W("l2", "%d × %d = %d" % (b, ka, L)))
    if kc != 1:
        lines.append(W("l2b", "%d × %d = %d" % (d, kc, L)))
    beats.append(B("So we cut both into the same size of piece. The smallest number both %d and %d go into is %d." % (b, d, L), *lines))
    conv, says = [], []
    if ka != 1:
        conv += [W("l3", "%d/%d = %d/%d" % (a, b, A, L)), {"op": "note", "line": "l3", "target": {"text": "%d/%d" % (a, b)}, "text": "× %d top and bottom" % ka}]
        says.append("%s: multiply the top and bottom by %d, and we get %s." % (say_f(a, b).capitalize(), ka, say_f(A, L)))
    if kc != 1:
        conv += [W("l4", "%d/%d = %d/%d" % (c, d, C, L)), {"op": "note", "line": "l4", "target": {"text": "%d/%d" % (c, d)}, "text": "× %d top and bottom" % kc}]
        says.append("%s: multiply the top and bottom by %d, and we get %s." % (say_f(c, d).capitalize(), kc, say_f(C, L)))
    if L <= 24:
        conv.append(bars((A, L), (C, L), labels=["%d/%d = %d/%d" % (a, b, A, L), "%d/%d = %d/%d" % (c, d, C, L)]))
    beats.append(B(" ".join(says), *conv))
    wrong_top = A + C if op == "−" else abs(A - C) if A != C else A
    beats.append(ASK(key + "t", "Now %s %s %s. What is it?" % (say_f(A, L), word, say_f(C, L)), "%d/%d" % (S, L),
                     ["%d/%d" % (wrong_top, L), "%d/%d" % (S, 2 * L)] if wrong_top != S else ["%d/%d" % (S + 1, L), "%d/%d" % (S, 2 * L)],
                     "The pieces are all the same size now, so %s the tops: %d %s %d is %d. The bottom stays %d." % ("add" if op == "+" else "subtract", A, "plus" if op == "+" else "minus", C, S, L)))
    fin = [W("l5", "%d/%d %s %d/%d = %d/%d" % (A, L, op, C, L, S, L))]
    say = "%d %s %d is %d. So the answer is %s." % (A, "and" if op == "+" else "take away", C, S, say_f(S, L))
    if op == "+":
        say = "%d and %d make %d. So the answer is %s." % (A, C, S, say_f(S, L))
    else:
        say = "%d take away %d leaves %d. So the answer is %s." % (A, C, S, say_f(S, L))
    if g > 1:
        fin += [W("l6", "%d/%d = %d/%d" % (S, L, p, q)), {"op": "note", "line": "l6", "target": {"text": "%d/%d" % (S, L)}, "text": "÷ %d top and bottom" % g}]
        say += " That can be made simpler: divide the top and the bottom by %d, and we get %s." % (g, say_f(p, q))
    fin += [W("l7", "%s = %s" % (expr, fs(ans)), "answer"), CIRC("l7", fs(ans))]
    beats.append(B(say, *fin))
    if op == "+":
        beats.append(B("The classic slip is adding the tops and adding the bottoms. That gives less than the bigger fraction on its own, so it cannot be the total."))
        beats.append(B("So: different bottoms? Make them the same first. Then add the tops."))
    else:
        beats.append(B("Check by adding back: %s plus %s is %s." % (say_f(S, L), say_f(C, L), say_f(A, L)), W("l8", "%d/%d + %d/%d = %d/%d" % (S, L, C, L, A, L))))
        beats.append(B("So: match the bottoms, subtract the tops, then simplify."))
    return Q(qtype, diff, text, fs(ans), wrong, "Yes! %s = %s." % (expr, fs(ans)), hints, steps, beats)


# ── compare_two ─────────────────────────────────────────────────────────────

def compare_two(a, b, c, d, diff):
    x, y = F(a, b), F(c, d)
    assert x != y and x.denominator == b and y.denominator == d
    big, small = (x, y) if x > y else (y, x)
    L = lcm(b, d)
    A, C = a * L // b, c * L // d
    assert (A > C) == (x > y) and a * d != c * b and ((a * d > c * b) == (x > y))
    key = "ct%d_%d_%d_%d" % (a, b, c, d)
    text = "Which is greater: %d/%d or %d/%d?" % (a, b, c, d)
    def eqv(x):
        k = L // x.denominator
        assert k > 1, (x, L)
        return "%d/%d = (%d × %d)/(%d × %d) = %d/%d" % (x.numerator, x.denominator, x.numerator, k, x.denominator, k, x.numerator * k, L)

    wrong = [(fs(small), "%s is a little smaller: %s, and %s." % (fs(small), eqv(small), eqv(big))),
             ("Both are equal", "They are not equal: %d/%d and %d/%d have different tops." % (A, L, C, L)),
             ("They cannot be compared", "Any two fractions can be compared: give them the same bottom, then compare the tops.")]
    hints = ["Give the two fractions the same bottom number.",
             "Both %d and %d go into %d. Change both fractions to %ds." % (b, d, L, L),
             similar([A, C], "A similar one: 2/3 or 3/5? 10/15 and 9/15, so 2/3 is greater.", "A similar one: 3/4 or 5/7? 21/28 and 20/28, so 3/4 is greater.")]
    steps = [("Both %d and %d go into %d." % (b, d, L), ""),
             ("%d/%d = %d/%d and %d/%d = %d/%d." % (a, b, A, L, c, d, C, L), ""),
             ("%d is more than %d, so %s is greater." % (max(A, C), min(A, C), fs(big)), "")]
    others = [m for m in (b + d, L // 2 if (L // 2) % b and (L // 2) % d else None, max(b, d) * 2 if (max(b, d) * 2) % min(b, d) else None, L + 1) if m and m != L]
    others = list(dict.fromkeys(others))[:2]
    beats = [
        B("Which is greater, %s or %s?" % (say_f(a, b), say_f(c, d)), GIVEN("l1", text)),
        B("Here they are as bars. They look very close! We cannot tell by eye, so we need pieces of the same size.", bars((a, b), (c, d))),
        ASK(key, "Which number do both %d and %d go into?" % (b, d), L, others,
            "Count up in %ds until you reach a number in the %d times table too. The first one is %d." % (max(b, d), min(b, d), L)),
        B("%d times %d is %d. So for %s, we multiply the top by %d too. That gives %s." % (b, L // b, L, say_f(a, b), L // b, say_f(A, L)),
          W("l2", "%d/%d = %d/%d" % (a, b, A, L)), {"op": "note", "line": "l2", "target": {"text": "%d/%d" % (a, b)}, "text": "× %d top and bottom" % (L // b)}),
        B("%d times %d is %d. So for %s, we multiply the top by %d too. That gives %s." % (d, L // d, L, say_f(c, d), L // d, say_f(C, L)),
          W("l3", "%d/%d = %d/%d" % (c, d, C, L)), {"op": "note", "line": "l3", "target": {"text": "%d/%d" % (c, d)}, "text": "× %d top and bottom" % (L // d)}),
        ASK(key + "w", "%s, or %s. Which is greater?" % (say_f(A, L), say_f(C, L)), "%d/%d" % (max(A, C), L), ["%d/%d" % (min(A, C), L), "they are equal"],
            "The pieces are the same size now, so count them. %d pieces is more than %d pieces." % (max(A, C), min(A, C))),
        B("%d is more than %d. So %s is the greater fraction." % (max(A, C), min(A, C), say_f(big.numerator, big.denominator)),
          W("l4", "%d/%d > %d/%d" % (max(A, C), L, min(A, C), L)), W("l5", "%s > %s" % (fs(big), fs(small)), "answer"), CIRC("l5", fs(big))),
        B("Any two fractions can be compared. Give them the same bottom, then compare the tops."),
    ]
    return Q("compare_two", diff, text, fs(big), wrong, "Yes! %d/%d is more than %d/%d, so %s is greater." % (max(A, C), L, min(A, C), L, fs(big)),
             hints, steps, beats, answer_check=lambda o: fv(o) == big)


# ── order_list ──────────────────────────────────────────────────────────────

def order_list(fr, want, method, diff):
    vals = [F(n, d) for n, d in fr]
    assert len(set(vals)) == 4 and all(F(n, d).denominator == d for n, d in fr)
    target = min(vals) if want == "smallest" else max(vals)
    ti = vals.index(target)
    tn, td = fr[ti]
    lst = ", ".join("%d/%d" % x for x in fr)
    key = "ol" + lst + want
    word = {"smallest": "Smallest", "greatest": "Greatest", "largest": "Largest"}[want]
    text = "Which fraction is the %s: %s?" % (want, lst)
    L_all = 1
    for _, d in fr:
        L_all = lcm(L_all, d)

    def why(n, d, v):
        """A true note for the option n/d: how it compares with the answer, with the sum that gives n/d."""
        rel = "bigger" if v > target else "smaller"
        head = "%d/%d is %s than %d/%d: " % (n, d, rel, tn, td)
        if method == "same_top":
            return head + "%d × 1/%d = %d/%d and %d × 1/%d = %d/%d, and a 1/%d piece is %s than a 1/%d piece." % (n, d, n, d, tn, td, tn, td, d, rel, td)
        if method == "short":
            return head + "1 − 1/%d = %d/%d and 1 − 1/%d = %d/%d, and the missing piece 1/%d is %s than 1/%d." % (
                d, n, d, td, tn, td, d, "smaller" if v > target else "bigger", td)
        if method == "half":
            if v > F(1, 2):
                return head + "1/2 + %s = %d/%d is more than one half, and %d/%d is less than one half, because %d × 2 = %d is less than %d." % (
                    frac(v - F(1, 2)), n, d, tn, td, tn, 2 * tn, td)
            return head + "1/2 − %s = %d/%d is less than one half, and %d/%d is more than one half, because %d × 2 = %d is more than %d." % (
                frac(F(1, 2) - v), n, d, tn, td, tn, 2 * tn, td)

        def as_l(nn, dd):
            k = L_all // dd
            return "(%d × %d)/(%d × %d) = %d/%d" % (nn, k, dd, k, nn * k, L_all) if k > 1 else "%d/%d" % (nn, dd)
        assert L_all // d > 1
        return head + "%s and %s." % (as_l(n, d), as_l(tn, td))

    wrong = []
    for (n, d), v in zip(fr, vals):
        if v != target:
            wrong.append(("%d/%d" % (n, d), why(n, d, v)))
    hints = ["Look for a shortcut before finding a common bottom.",
             {"same_top": "The tops are the same: the bigger the bottom, the smaller the pieces.",
              "short": "Each fraction is one piece short of a whole. Compare the missing pieces.",
              "half": "Compare each fraction with one half: double the top and compare it with the bottom.",
              "lcd": "Change all four fractions to the same bottom number, then compare the tops."}[method],
             similar([tn, td], "A similar one: of 2/3, 2/5, 2/9 and 2/7, the smallest is 2/9.", "A similar one: of 3/4, 3/5, 3/8 and 3/7, the smallest is 3/8.")]
    beats = [B("Four fractions, and we want the %s." % want, GIVEN("l1", "%s.   %s?" % (lst, word)))]
    if method == "same_top":
        t = fr[0][0]
        assert all(n == t for n, _ in fr)
        ds = sorted(d for _, d in fr)
        steps = [("All the tops are %d, so compare the pieces." % t, ""), ("The bigger the bottom, the smaller each piece.", ""),
                 ("So the %s is %d/%d." % (want, tn, td), "")]
        pick_d = ds[-1] if want == "smallest" else ds[0]
        beats += [
            B("This time the tops are the same. Every fraction has %d pieces. But the pieces are different sizes." % t),
            ASK(key, "Which bottom number gives the %s pieces?" % ("smallest" if want == "smallest" else "biggest"), pick_d, [x for x in ds if x != pick_d][:2],
                "Cut a roti into many pieces and each piece is small. Cut it into a few and they are big. More pieces, smaller pieces."),
            B("%d pieces of that size make the %s amount." % (t, want), bars(*[(1, d) for d in ds], labels=["1/%d" % d for d in ds])),
            B("So in order from smallest to greatest:", W("l2", " < ".join("%d/%d" % (t, d) for d in reversed(ds)))),
            B("The %s is %s." % (want, say_f(tn, td)), LB("l3", "%s: %d/%d" % (word, tn, td), "answer"), CIRC("l3", "%d/%d" % (tn, td))),
            B("So when the tops are the same: the bigger the bottom, the smaller the fraction."),
        ]
    elif method == "short":
        assert all(d - n == 1 for n, d in fr)
        steps = [("Each fraction is 1 whole take away one piece: %s." % ", ".join("%d/%d = 1 − 1/%d" % (n, d, d) for n, d in fr[:2]), ""),
                 ("The %s fraction has the %s piece missing." % (want, "smallest" if want != "smallest" else "biggest"), ""),
                 ("So the %s is %d/%d." % (want, tn, td), "")]
        n0, d0 = fr[0]
        gap = "1/%d" % td
        beats += [
            B("Look closely. In every fraction, the top is just 1 less than the bottom. So each one is a whole with one piece missing."),
            ASK(key, "%s is 1 whole with which piece missing?" % say_f(n0, d0).capitalize(), "1/%d" % d0, ["%d/%d" % (n0, d0), "1/%d" % n0],
                "A whole is %d over %d, and we have %d of them. So 1 piece of size 1 over %d is missing." % (d0, d0, n0, d0)),
            B("So each fraction is 1 whole, take away one small piece.", *[W("l%d" % (i + 2), "%d/%d = 1 − 1/%d" % (n, d, d)) for i, (n, d) in enumerate(fr)]),
            ASK(key + "g", "Here is the key idea. Which missing piece is the %s?" % ("smallest" if want != "smallest" else "biggest"), gap,
                ["1/%d" % d for _, d in fr if d != td][:2], "More pieces in a whole means smaller pieces."),
            B("Take away the %s piece, and the %s amount is left. So %s is the %s." % ("smallest" if want != "smallest" else "biggest", "most" if want != "smallest" else "least",
                                                                                   say_f(tn, td), want),
              LB("l6", "%s: %d/%d" % (word, tn, td), "answer"), CIRC("l6", "%d/%d" % (tn, td))),
            B("When every fraction is one piece short of a whole, compare the missing pieces."),
        ]
    elif method == "half":
        below = [(n, d) for n, d in fr if 2 * n < d]
        above = [(n, d) for n, d in fr if 2 * n > d]
        if want == "smallest":
            assert len(below) == 1 and below[0] == (tn, td) and len(above) == 3
        else:
            assert len(above) == 1 and above[0] == (tn, td) and len(below) == 3
        side = ">" if want == "smallest" else "<"
        rest = [x for x in fr if x != (tn, td)]
        steps = [("Compare each with one half: double the top and compare it with the bottom.", ""),
                 ("%s are all %s one half." % (", ".join("%d/%d" % x for x in rest), "more than" if want == "smallest" else "less than"), ""),
                 ("%d/%d is the only one %s one half, so it is the %s." % (tn, td, "below" if want == "smallest" else "above", want), "")]
        beats += [
            B("The bottoms are all different. A common bottom would be huge! So here is a clever trick: compare each fraction with one half."),
            B("If double the top is bigger than the bottom, the fraction is more than half. If it is smaller, the fraction is less than half."),
            B("Three of them first.", *sum([[W("l%d" % (i + 2), "%d/%d %s 1/2" % (n, d, side)),
                                              {"op": "note", "line": "l%d" % (i + 2), "target": {"text": "%d/%d" % (n, d)}, "text": "%d × 2 = %d" % (n, 2 * n)}]
                                             for i, (n, d) in enumerate(rest)], [])),
            ASK(key, "Now %s. Double %d is %d. Is it more than half, or less than half?" % (say_f(tn, td), tn, 2 * tn),
                "less than half" if want == "smallest" else "more than half", ["more than half" if want == "smallest" else "less than half", "exactly half"],
                "Double the top is %d, and the bottom is %d." % (2 * tn, td), W("l5", "%d × 2 = %d" % (tn, 2 * tn))),
            B("It is the only one on its side of one half. So the %s is %s." % (want, say_f(tn, td)),
              W("l6", "%d/%d %s 1/2" % (tn, td, "<" if want == "smallest" else ">")), LB("l7", "%s: %d/%d" % (word, tn, td), "answer"), CIRC("l7", "%d/%d" % (tn, td))),
            B("When the bottoms are awkward, compare with one half first. It can save a lot of work."),
        ]
    else:
        L = 1
        for _, d in fr:
            L = lcm(L, d)
        tops = [n * L // d for n, d in fr]
        assert (min(tops) if want == "smallest" else max(tops)) == tn * L // td
        steps = [("All four bottoms go into %d." % L, ""),
                 ("As %ds: %s." % (L, ", ".join("%d/%d" % (t, L) for t in tops)), ""),
                 ("The %s top is %d, so the %s is %d/%d." % ("smallest" if want == "smallest" else "biggest", tn * L // td, want, tn, td), "")]
        beats += [
            ASK(key, "The bottoms are %s. Which number do all of them go into?" % ", ".join(str(d) for _, d in fr), L, [L // 2 if any((L // 2) % d for _, d in fr) else L + 2, sum(d for _, d in fr)],
                "Try the biggest bottom and its times table until every bottom goes in. The first such number is %d." % L),
            B("Change each fraction to %ds." % L, *[W("l%d" % (i + 2), "%d/%d = %d/%d" % (n, d, t, L)) for i, ((n, d), t) in enumerate(zip(fr, tops))]),
            B("Now the pieces are all the same size, so compare the tops: %s." % ", ".join(str(t) for t in tops),
              W("l6", " < ".join("%d/%d" % (t, L) for t in sorted(tops)))),
            B("The %s top is %d, which belongs to %s." % ("smallest" if want == "smallest" else "biggest", tn * L // td, say_f(tn, td)),
              LB("l7", "%s: %d/%d" % (word, tn, td), "answer"), CIRC("l7", "%d/%d" % (tn, td))),
            B("Same bottoms make fractions easy to compare: just look at the tops."),
        ]
    return Q("order_list", diff, text, "%d/%d" % (tn, td), wrong, "Yes! %d/%d is the %s." % (tn, td, want), hints, steps, beats,
             answer_check=lambda o: fv(o) == target)


# ── missing_equiv ───────────────────────────────────────────────────────────

def missing_equiv(a, b, n, diff):
    assert gcd(a, b) == 1 and n % b == 0
    k = n // b
    ans = a * k
    assert F(ans, n) == F(a, b)
    key = "me%d_%d_%d" % (a, b, n)
    text = pick(key, ["Find the missing number: %d/%d = ?/%d" % (a, b, n), "What number goes in the box?  %d/%d = □/%d" % (a, b, n)])
    near = a * k + k
    wrong = distinct(str(ans), [nslip("%d + %d" % (a, n - b), "This adds %d to the top because the bottom went up by %d: {sum}. Multiply instead: the bottom was multiplied by %d." % (n - b, n - b, k)),
                                nslip("%d ÷ %d" % (n, b), "That is what the bottom was multiplied by: {sum}. The top must be multiplied by %d too." % k),
                                (str(near), "Check it: %d ÷ %d = %d, so %d/%d is %d/%d, not %d/%d." % (near, k, a + 1, near, n, a + 1, b, a, b)),
                                nslip("%d − %d" % (n, a), "This takes the top from the new bottom: {sum}. Multiply the top by %d instead." % k)])
    hints = ["The bottom was multiplied by some number. Which one?",
             "Multiply the top by the same number.",
             similar([ans], "A similar one: 2/3 = ?/12. 3 × 4 = 12, so the top is 2 × 4 = 8.", "A similar one: 3/5 = ?/20. 5 × 4 = 20, so the top is 3 × 4 = 12.")]
    steps = [("%d × %d = %d, so the bottom was multiplied by %d." % (b, k, n, k), ""), ("The top is multiplied by %d too: %d × %d = %d." % (k, a, k, ans), ""),
             ("So %d/%d = %d/%d, and the missing number is %d." % (a, b, ans, n, ans), "")]
    fig = [bars((a, b), (0, n), labels=["%d/%d" % (a, b), "?/%d" % n])] if n <= 24 else []
    beats = [
        B("Two equal fractions, but one top number is hiding. %s equals something over %d." % (say_f(a, b).capitalize(), n), GIVENM("l1", "%d/%d = ?/%d" % (a, b, n))),
        B("Here is %s as a bar. Underneath is the very same bar, cut into %d smaller pieces." % (say_f(a, b), n) if fig else
          "The second fraction has many more pieces, but it must be the same amount.", *fig),
        ASK(key, "Start with the bottoms. What was %d multiplied by to make %d?" % (b, n), k, [n - b, k + 1] if n - b != k + 1 else [n - b, k + 2],
            "Use the %d times table. %d times %d is %d." % (b, b, k, n)),
        B("%d times %d is %d. Every piece was cut into %d smaller pieces." % (b, k, n, k), W("l2", "%d × %d = %d" % (b, k, n)),
          {"op": "note", "line": "l1", "target": {"text": str(b)}, "text": "× %d" % k, "place": "below"}),
        ASK(key + "t", "So to keep the two fractions equal, what must happen to the top?", "multiply it by %d too" % k, ["add %d to it" % (n - b), "leave it as %d" % a],
            "Every shaded piece was cut up as well. So the top must be multiplied by the same number, %d." % k),
        B("The top gets the same treatment. %d times %d is %d." % (a, k, ans), W("l3", "%d × %d = %d" % (a, k, ans)),
          *([bars((a, b), (ans, n))] if fig else [])),
        B("So %s equals %s. The missing number is %d." % (say_f(a, b), say_f(ans, n), ans), W("l4", "%d/%d = %d/%d" % (a, b, ans, n), "answer"), CIRC("l4", str(ans))),
        B("The rule to keep: top and bottom always get multiplied by the same number."),
    ]
    return Q("missing_equiv", diff, text, str(ans), wrong, "Yes! %d/%d = %d/%d." % (a, b, ans, n), hints, steps, beats)


# ── mixed_star ──────────────────────────────────────────────────────────────

def mixed_star(w, r, d, diff):
    assert 0 < r < d
    ans = w * d + r
    assert F(ans, d) == w + F(r, d)
    key = "ms%d_%d_%d" % (w, r, d)
    text = "★/%d = %d %d/%d. Which number does ★ stand for?" % (d, w, r, d)
    wrong = distinct(str(ans), [nslip("%d × %d" % (w, d), "That is only the wholes: {sum}. Add the %d extra pieces too." % r),
                                nslip("%d × %d + %d" % (w, r, d), "This multiplies the whole number by the top and adds the bottom: {sum}. Multiply the whole number by the bottom, then add the top."),
                                nslip("%d + %d" % (w, r), "This adds the whole number and the top: {sum}. Each whole is %d pieces." % d),
                                nslip("%d × %d + %d" % (w + 1, d, r), "This counts one whole too many: {sum}. There are %d wholes." % w)])
    hints = ["Each whole is %d pieces of size 1/%d." % (d, d),
             "Multiply the whole number by the bottom, then add the top.",
             similar([ans], "A similar one: ★/7 = 4 3/7, so ★ = 4 × 7 + 3 = 31.", "A similar one: ★/9 = 5 2/9, so ★ = 5 × 9 + 2 = 47.")]
    steps = [("%d wholes = %d × %d = %d pieces of size 1/%d." % (w, w, d, w * d, d), ""), ("Add the %d extra pieces: %d + %d = %d." % (r, w * d, r, ans), ""),
             ("So ★ = %d." % ans, "")]
    beats = [
        B("Star over %d equals %d and %s. Which number is the star?" % (d, w, say_f(r, d)), GIVEN("l1", "?/%d = %d %d/%d" % (d, w, r, d))),
        B("%d and %s is a mixed number. We must turn it into %ds only. The star is how many of them there are altogether." % (w, say_f(r, d), d)),
        ASK(key, "How many pieces of size 1 over %d are in 1 whole?" % d, d, [r, w] if r != w else [r, w + 1],
            "A whole cut into %d equal pieces has %d of them." % (d, d)),
    ]
    if d > 10:
        t, u = d // 10 * 10, d % 10
        ls = [W("l2", "%d × %d = %d" % (w, t, w * t))]
        sy = "So %d wholes are %d times %d. Let's split it up: %d times %d is %d" % (w, w, d, w, t, w * t)
        if u:
            ls.append(W("l3", "%d × %d = %d" % (w, u, w * u)))
            ls.append(W("l4", "%d + %d = %d" % (w * t, w * u, w * d)))
            sy += ", and %d times %d is %d. Together that is %d." % (w, u, w * u, w * d)
        else:
            sy += "."
        ls.append(W("l5", "%d × %d = %d" % (w, d, w * d)))
        beats.append(B(sy, *ls))
    else:
        beats.append(B("So %d wholes are %d times %d, which is %d." % (w, w, d, w * d), W("l5", "%d × %d = %d" % (w, d, w * d))))
    beats += [
        ASK(key + "a", "We have %d pieces from the wholes. What about the %s?" % (w * d, say_f(r, d)), "add %d" % r, ["nothing more to do", "multiply by %d" % r],
            "The mixed number has %d extra pieces, as well as the %d wholes. So we add %d." % (r, w, r)),
        B("%d plus %d is %d." % (w * d, r, ans), W("l6", "%d + %d = %d" % (w * d, r, ans))),
        B("So the star is %d." % ans, LB("l7", "%d/%d = %d %d/%d" % (ans, d, w, r, d), "answer"), CIRC("l7", str(ans))),
        B("The rule: wholes times the bottom, plus the top. That gives the new top, and the bottom stays the same."),
    ]
    return Q("mixed_star", diff, text, str(ans), wrong, "Yes! %d × %d + %d = %d." % (w, d, r, ans), hints, steps, beats)


# ── to_mixed ────────────────────────────────────────────────────────────────

def to_mixed(n, d, diff):
    q, r = divmod(n, d)
    assert r and q >= 2 and gcd(n, d) == 1
    assert q * d + r == n
    key = "tm%d_%d" % (n, d)
    ans = "%d %d/%d" % (q, r, d)
    text = pick(key, ["Express %d/%d as a mixed fraction." % (n, d), "Write %d/%d as a mixed number." % (n, d)])
    def as_top(w_, t_):
        """'w t/d is (w × d + t)/d = N/d': the sum that gives the mixed number w t/d."""
        return "%d %d/%d is (%d × %d + %d)/%d = %d/%d" % (w_, t_, d, w_, d, t_, d, w_ * d + t_, d)
    wrong = distinct(ans, [("%d %d/%d" % (q + 1, r, d), "That is one whole too many: %s, which is more than %d/%d." % (as_top(q + 1, r), n, d)),
                           ("%d %d/%d" % (q - 1, r, d), "That is one whole too few: %s, which is less than %d/%d." % (as_top(q - 1, r), n, d)),
                           ("%d %d/%d" % (q, d - r, d), "The top must be what is left over after the wholes, not what a whole still needs: %s, not %d/%d." % (as_top(q, d - r), n, d)),
                           ("%d %d/%d" % (r, q, d) if q < d else None, "This swaps the whole number and the top: %s, not %d/%d." % (as_top(r, q), n, d))])
    hints = ["Every %d pieces make one whole, so divide %d by %d." % (d, n, d),
             "The quotient is the whole number; the remainder goes on top.",
             similar([q, r], "A similar one: 47/6. 6 × 7 = 42, with 5 left over, so 47/6 = 7 5/6.", "A similar one: 38/5. 5 × 7 = 35, with 3 left over, so 38/5 = 7 3/5.")]
    steps = [("%d ÷ %d = %d remainder %d, because %d × %d = %d." % (n, d, q, r, d, q, q * d), ""),
             ("The wholes are %d and the remainder %d goes on top." % (q, r), ""), ("So %d/%d = %s." % (n, d, ans), "")]
    beats = [B("%s. A big top number! We will turn it into a mixed number." % say_f(n, d).capitalize(), GIVENM("l1", "%d/%d = ?" % (n, d)))]
    if q >= 10:
        rest = n - 10 * d
        q2 = rest // d
        beats += [
            B("Every %d pieces make a whole, so we divide %d by %d. Let's do it in two bites. First, %d times 10 is %d." % (d, n, d, d, 10 * d), W("l2", "%d × 10 = %d" % (d, 10 * d))),
            ASK(key, "We have used %d of the %d. How many are left?" % (10 * d, n), rest, [rest + 10, rest - 10 if rest > 10 else rest + 20],
                "We need %d take away %d. Check by adding: %d plus %d is %d." % (n, 10 * d, 10 * d, rest, n)),
            B("%d take away %d is %d. Now, how many %ds fit into %d? %d times %d is %d." % (n, 10 * d, rest, d, rest, d, q2, q2 * d),
              W("l3", "%d − %d = %d" % (n, 10 * d, rest)), W("l4", "%d × %d = %d" % (d, q2, q2 * d))),
            B("So altogether %d fits 10 times, and then %d more times. That is %d wholes." % (d, q2, q), W("l5", "10 + %d = %d" % (q2, q))),
        ]
        left_from = rest
        used = q2 * d
    else:
        beats += [
            B("Every %d pieces make a whole, so we divide %d by %d." % (d, n, d)),
            ASK(key, "Which is the biggest number in the %d times table that is not more than %d?" % (d, n), q * d, [(q + 1) * d, (q - 1) * d],
                "Count in %ds: %d times %d is %d, and one more %d would go past %d." % (d, d, q, q * d, d, n)),
            B("%d times %d is %d. So there are %d wholes." % (d, q, q * d, q), W("l4", "%d × %d = %d" % (d, q, q * d))),
        ]
        left_from, used = n, q * d
    beats += [
        ASK(key + "r", "And what is left over after the %d?" % used, r, [x for x in (r + 1, r - 1, r + 2) if x > 0 and x != r][:2],
            "We need %d take away %d." % (left_from, used)),
        B("%d take away %d is %d. Those %d are pieces of size 1 over %d. So %s is %d, and %s." % (left_from, used, r, r, d, say_f(n, d), q, say_f(r, d)),
          W("l6", "%d − %d = %d" % (left_from, used, r)), LB("l7", "%d/%d = %s" % (n, d, ans), "answer"), CIRC("l7", ans)),
        B("Check: %d times %d is %d, and %d more is %d. It works." % (d, q, q * d, r, n), W("l8", "%d × %d = %d" % (d, q, q * d)), W("l9", "%d + %d = %d" % (q * d, r, n))),
        B("For a big top number, divide in easy bites. What is left over goes on top."),
    ]
    return Q("to_mixed", diff, text, ans, wrong, "Yes! %d × %d + %d = %d, so %d/%d = %s." % (d, q, r, n, n, d, ans), hints, steps, beats)


# ── fraction_of ─────────────────────────────────────────────────────────────

def fraction_of(N, a, b, mode, name, item, diff):
    assert N % b == 0 and gcd(a, b) == 1 and a < b
    part = N // b
    give = a * part
    assert give * b == a * N
    ans = give if mode == "of" else N - give
    assert mode == "of" or ans == (b - a) * part
    key = "fo%d_%d_%d%s" % (N, a, b, mode)
    if mode == "of":
        text = pick(key, ["What is %d/%d of %d?" % (a, b, N), "%s has %d %s and gives away %d/%d of them. How many %s does %s give away?" % (name, N, item, a, b, item, name)])
        cands = [nslip("%d ÷ %d" % (N, b), "That is only one part: {sum}. The top number is %d, so take %d parts." % (a, a)),
                 nslip("(%d − %d) × %d" % (b, a, part), "That is what is left over: {sum}. The question asks for the %d parts." % a),
                 nslip("%d ÷ %d" % (N, a), "This divides by the top number: {sum}. Divide by the bottom, then multiply by the top.") if N % a == 0 else (None, None),
                 nslip("%d × %d" % (a + 1, part), "That is one part too many: {sum}. Take %d parts of %d." % (a, part))]
    else:
        text = "%s has %d %s. %s gives %d/%d of them to a friend. How many %s does %s have left?" % (name, N, item, name, a, b, item, name)
        cands = [nslip("%d × %d" % (a, part), "That is how many %s were given away: {sum}. The question asks how many are left." % item),
                 nslip("%d − %d" % (N, part), "This takes away only 1/%d: {sum}. But %d/%d were given away." % (b, a, b)) if a > 1 else (None, None),
                 nslip("%d ÷ %d" % (N, b), "That is one part: {sum}. Take the %d given-away parts from %d." % (a, N)),
                 nslip("%d × %d" % (b - a + 1, part), "That leaves one part too many: {sum}. %s gave away %d parts." % (name, a)),
                 nslip("%d ÷ %d" % (N, a), "This divides by the top number: {sum}. Divide by the bottom to find one part.") if N % a == 0 else (None, None)]
    wrong = distinct(str(ans), cands)
    hints = ["Divide by the bottom number to find one part.",
             "Multiply one part by the top number." + ("" if mode == "of" else " Then read carefully: how many are left?"),
             similar([ans], "A similar one: 3/4 of 28: 28 ÷ 4 = 7, and 3 × 7 = 21.", "A similar one: 2/5 of 35: 35 ÷ 5 = 7, and 2 × 7 = 14.")]
    steps = [("One part: %d ÷ %d = %d." % (N, b, part), ""), ("%d parts: %d × %d = %d." % (a, a, part, give), "")]
    if mode != "of":
        steps.append(("Left: %d − %d = %d %s." % (N, give, ans, item), ""))
    if mode == "of":
        given = "%d/%d of %d = ?" % (a, b, N) if text.startswith("What") else "%d/%d of %d %s = ?" % (a, b, N, item)
        beats = [
            B("We need %s of %d." % (say_f(a, b), N), GIVENM("l1", given)),
            B("The bottom number is %d, so we share %d into %d equal groups. Here are %d counters." % (b, N, b, N), FIG("fig", {"kind": "set", "total": N, "groups": b})),
            ASK(key, "What is %d divided by %d?" % (N, b), part, [part + 1, N - b] if N - b not in (part, part + 1) else [part + 1, part + 2],
                "Check by multiplying: %d times %d is %d. So each group holds %d." % (b, part, N, part)),
            B("%d divided by %d is %d. So one part is %d." % (N, b, part, part), W("l2", "%d ÷ %d = %d" % (N, b, part))),
            ASK(key + "y", "Is %d our answer?" % part, "No, we need %d parts" % a, ["Yes, %d is the answer" % part], "%d is only one part. The top number is %d, so we need %d of those groups." % (part, a, a)),
            B("The top number is %d, so we take %d groups. %d times %d is %d." % (a, a, a, part, give), W("l3", "%d × %d = %d" % (a, part, give)),
              FIG("fig", {"kind": "set", "total": N, "groups": b, "shadedGroups": a})),
            B("So %s of %d is %d." % (say_f(a, b), N, give), W("l4", "%d/%d of %d = %d" % (a, b, N, give), "answer"), CIRC("l4", str(give))),
            B("Divide by the bottom, multiply by the top."),
        ]
    else:
        beats = [
            B("Here is our story. %s has %d %s, and %s of them go to a friend. How many does %s keep?" % (name, N, item, say_f(a, b), name),
              GIVEN("l1", "%s: %d %s, gives away %d/%d" % (name, N, item, a, b))),
            B("Let's draw the %d %s. The bottom number is %d, so we share them into %d equal groups." % (N, item, b, b), FIG("fig", {"kind": "set", "total": N, "groups": b, "item": item})),
            ASK(key, "How many %s are in each group?" % item, part, [b, N - b] if N - b not in (part, b) else [b, part + 1],
                "We are sharing %d equally into %d groups. Sharing equally is dividing." % (N, b)),
            B("%d divided by %d is %d. So each group holds %d." % (N, b, part, part), W("l2", "%d ÷ %d = %d" % (N, b, part))),
            B("%s gives away %d of those groups. %d times %d is %d, so %d %s go to the friend." % (name, a, a, part, give, give, item),
              W("l3", "%d × %d = %d" % (a, part, give)), FIG("fig", {"kind": "set", "total": N, "groups": b, "shadedGroups": a, "item": item})),
            ASK(key + "l", "Careful now. The question asks how many are left. So what do we do with the %d?" % give, "take it away from %d" % N,
                ["add it to %d" % N, "nothing, %d is the answer" % give], "%d is how many went to the friend. What is left is %d take away %d." % (give, N, give)),
            B("%d take away %d leaves %d. %s keeps %d %s." % (N, give, ans, name, ans, item), W("l4", "%d − %d = %d" % (N, give, ans), "answer"), CIRC("l4", str(ans))),
            B("Check with the picture. %d groups were not given away, and %d times %d is %d. It matches." % (b - a, b - a, part, ans), W("chk", "%d × %d = %d" % (b - a, part, ans))),
            B("The plan: divide by the bottom number, multiply by the top, and then check what the question is really asking for."),
        ]
    return Q("fraction_of", diff, text, str(ans), wrong, "Yes! That is %d." % ans, hints, steps, beats)


# ── lowest_terms ────────────────────────────────────────────────────────────

def lowest_terms(n, d, s, diff):
    g = gcd(n, d)
    assert g % s == 0 and g > s
    t = g // s
    p, q = n // g, d // g
    assert F(n, d) == F(p, q) and gcd(p, q) == 1
    key = "lt%d_%d" % (n, d)
    text = pick(key, ["Reduce %d/%d to its lowest terms." % (n, d), "Write %d/%d in its simplest form." % (n, d)])
    wrong = distinct(fs(F(p, q)), [fsum("(%d ÷ %d)/(%d ÷ %d)" % (n, g, d, s), "This divides the top by %d but the bottom only by %d: {sum}. Top and bottom must be divided by the same number." % (g, s),
                                        "%d/%d" % (p, d // s)),
                                   fsum("(%d ÷ %d)/(%d ÷ %d)" % (n, s, d, g), "This divides the bottom by %d but the top only by %d: {sum}. Top and bottom must be divided by the same number." % (g, s),
                                        "%d/%d" % (n // s, q)),
                                   fsum("(%d − %d)/%d" % (d, n, d), "That is the part left over: {sum}, not %d out of %d." % (n, d), fs(F(d - n, d)), mid_(d - n, d))])
    hints = ["Find a number that goes into both the top and the bottom.",
             "Keep dividing the top and the bottom by the same number until only 1 goes into both.",
             similar([p, q], "A similar one: 84/126: ÷ 2 gives 42/63, then ÷ 21 gives 2/3.", "A similar one: 90/135: ÷ 5 gives 18/27, then ÷ 9 gives 2/3.")]
    steps = [("%d ÷ %d = %d and %d ÷ %d = %d." % (n, s, n // s, d, s, d // s), ""), ("%d ÷ %d = %d and %d ÷ %d = %d." % (n // s, t, p, d // s, t, q), ""),
             ("So %d/%d = %d/%d." % (n, d, p, q), "")]
    others = [x for x in (2, 3, 5, 7) if x != s and (n % x or d % x)][:2]
    beats = [
        B("We must make %s as simple as we can. Big numbers, but we take one small step at a time." % say_f(n, d), GIVENM("l1", "%d/%d = ?" % (n, d))),
        ASK(key, "Which small number goes into both %d and %d?" % (n, d), s, others, "Test each one on both numbers. Only %d goes into both." % s),
        B("%d divided by %d is %d, and %d divided by %d is %d. So our fraction becomes %s." % (n, s, n // s, d, s, d // s, say_f(n // s, d // s)),
          W("l2", "%d ÷ %d = %d" % (n, s, n // s)), W("l3", "%d ÷ %d = %d" % (d, s, d // s)), W("l4", "%d/%d = %d/%d" % (n, d, n // s, d // s)),
          {"op": "note", "line": "l4", "target": {"text": "%d/%d" % (n, d)}, "text": "÷ %d top and bottom" % s}),
        ASK(key + "b", "Are we finished? Which number goes into both %d and %d?" % (n // s, d // s), t, [x for x in (2, 3, 5, 7, 11) if (n // s) % x or (d // s) % x][:2],
            "Both %d and %d are in the %d times table." % (n // s, d // s, t)),
        B("%d times %d is %d, and %d times %d is %d. So we divide the top and the bottom by %d." % (t, p, n // s, t, q, d // s, t),
          W("l5", "%d = %d × %d" % (n // s, t, p)), W("l6", "%d = %d × %d" % (d // s, t, q))),
        B("That leaves %d on top and %d below. Nothing but 1 goes into both, so we stop." % (p, q),
          W("l7", "%d/%d = %d/%d" % (n // s, d // s, p, q)), {"op": "note", "line": "l7", "target": {"text": "%d/%d" % (n // s, d // s)}, "text": "÷ %d top and bottom" % t},
          W("l8", "%d/%d = %d/%d" % (n, d, p, q), "answer"), CIRC("l8", "%d/%d" % (p, q))),
        B("Check by multiplying back. %d times %d is %d, and %d times %d is %d. It works." % (p, g, n, q, g, d), W("l9", "%d × %d = %d" % (p, g, n)), W("l10", "%d × %d = %d" % (q, g, d))),
        B("So to reduce a fraction: keep dividing the top and bottom by the same number, until only 1 goes into both."),
    ]
    return Q("lowest_terms", diff, text, "%d/%d" % (p, q), wrong, "Yes! %d/%d = %d/%d." % (n, d, p, q), hints, steps, beats)


# ── time_fraction ───────────────────────────────────────────────────────────

def time_fraction(amount, unit, diff):
    whole, wname, slip = {"hours": (24, "a day", 12), "minutes": (60, "an hour", 100)}[unit]
    x = F(amount, whole)
    p, q = x.numerator, x.denominator
    g = whole // q
    assert g * q == whole and g * p == amount and g > 1
    key = "tf%d%s" % (amount, unit)
    text = pick(key, ["What fraction of %s is %d %s?" % (wname, amount, unit), "%d %s is what fraction of %s?" % (amount, unit, wname)])
    def over(top, bottom):
        """'(top ÷ h)/(bottom ÷ h)' with h their biggest common factor ('top ÷ bottom' when it is 1)."""
        h = gcd(top, bottom)
        return "(%d ÷ %d)/(%d ÷ %d)" % (top, h, bottom, h) if h > 1 else "%d ÷ %d" % (top, bottom)
    c_slip = fsum(over(amount, slip), "This takes %s as %d %s: {sum}. But %s has %d %s." % (wname, slip, unit, wname, whole, unit), fs(F(amount, slip)))
    c_rest = fsum("(%d − %d)/%d" % (whole, amount, whole), "That is the rest of %s, not the %d %s: {sum}." % (wname, amount, unit),
                  fs(F(whole - amount, whole)), mid_(whole - amount, whole))
    c_flip = fsum(over(whole, amount), "This turns the fraction upside down: {sum}. The %d %s go on top, over the %d %s in %s." % (amount, unit, whole, unit, wname),
                  fs(F(whole, amount)))
    wrong = distinct(fs(x), [c_rest, c_slip, c_flip] if unit == "hours" else [c_slip, c_rest, c_flip])
    hints = ["First find how many %s there are in %s." % (unit, wname),
             "Put %d over that number, then simplify." % amount,
             similar([p, q], "A similar one: 6 hours of a day is 6/24 = 1/4.", "A similar one: 20 minutes of an hour is 20/60 = 1/3.")]
    steps = [("%s has %d %s." % (wname.capitalize(), whole, unit), ""), ("So the fraction is %d/%d." % (amount, whole), ""),
             ("%d/%d = %d/%d, dividing the top and the bottom by %d." % (amount, whole, p, q, g), "")]
    beats = [
        B("%d %s is what fraction of %s?" % (amount, unit, wname), GIVEN("l1", "%d %s = what fraction of %s?" % (amount, unit, wname))),
        ASK(key, "First we need the whole. How many %s are in %s?" % (unit, wname), whole, [slip, whole // 2 if whole // 2 != slip else whole * 2],
            "%s has %d %s." % (wname.capitalize(), whole, unit)),
        B("%s has %d %s. So %d %s is %d out of %d, which we write as %s." % (wname.capitalize(), whole, unit, amount, unit, amount, whole, say_f(amount, whole)),
          W("l2", "%d/%d" % (amount, whole))),
        ASK(key + "g", "Now we simplify. What is the biggest number that goes into both %d and %d?" % (amount, whole), g, [x for x in (2, 3, 4, 5, 6, 10, 12) if x != g and (amount % x == 0 or whole % x)][:2],
            "%d times %d is %d, and %d times %d is %d." % (g, p, amount, g, q, whole)),
        B("%d times %d is %d, and %d times %d is %d. So we divide the top and bottom by %d. That gives %s." % (g, p, amount, g, q, whole, g, say_f(p, q)),
          W("l3", "%d × %d = %d" % (g, q, whole)), W("l4", "%d/%d = %d/%d" % (amount, whole, p, q), "answer"),
          {"op": "note", "line": "l4", "target": {"text": "%d/%d" % (amount, whole)}, "text": "÷ %d top and bottom" % g}, CIRC("l4", "%d/%d" % (p, q))),
        B("Does that feel right? %d lots of %s make up %s." % (q, say_f(p, q) if p > 1 else "that time", wname)),
        B("So for a fraction of %s: put the %s over %d, then simplify." % (wname, unit, whole)),
    ]
    return Q("time_fraction", diff, text, fs(x), wrong, "Yes! %d/%d = %s." % (amount, whole, fs(x)), hints, steps, beats)


def items():
    out = []
    for a, b, c, d, op, df in [(2, 5, 1, 3, "+", "Easy"), (3, 8, 5, 12, "+", "Hard"), (1, 6, 4, 9, "+", "Medium"), (7, 15, 3, 10, "+", "Hard"), (2, 7, 1, 2, "+", "Medium")]:
        out.append(add_sub(a, b, c, d, op, df))
    for a, b, c, d, op, df in [(7, 10, 1, 4, "−", "Medium"), (5, 6, 3, 8, "−", "Hard"), (11, 12, 3, 4, "−", "Medium"), (8, 9, 5, 6, "−", "Hard")]:
        out.append(add_sub(a, b, c, d, op, df))
    for a, b, c, d, df in [(7, 9, 4, 5, "Hard"), (4, 7, 3, 5, "Medium"), (3, 7, 2, 5, "Medium"), (9, 11, 5, 6, "Hard")]:
        out.append(compare_two(a, b, c, d, df))
    for fr, want, method, df in [([(5, 9), (5, 12), (5, 7), (5, 11)], "smallest", "same_top", "Easy"),
                                 ([(14, 15), (11, 12), (20, 21), (8, 9)], "greatest", "short", "Hard"),
                                 ([(4, 7), (9, 17), (7, 15), (6, 11)], "smallest", "half", "Hard"),
                                 ([(3, 7), (8, 19), (5, 9), (6, 13)], "greatest", "half", "Hard"),
                                 ([(2, 3), (5, 8), (7, 12), (3, 4)], "smallest", "lcd", "Medium")]:
        out.append(order_list(fr, want, method, df))
    for a, b, n, df in [(4, 7, 35, "Easy"), (5, 6, 42, "Easy"), (3, 11, 66, "Medium"), (7, 9, 63, "Medium")]:
        out.append(missing_equiv(a, b, n, df))
    for w, r, d, df in [(7, 5, 13, "Medium"), (8, 11, 17, "Hard"), (9, 4, 7, "Medium"), (5, 16, 23, "Hard")]:
        out.append(mixed_star(w, r, d, df))
    for n, d, df in [(127, 9, "Hard"), (89, 6, "Medium"), (143, 12, "Hard"), (61, 7, "Medium")]:
        out.append(to_mixed(n, d, df))
    for N, a, b, mode, name, item, df in [(56, 5, 7, "of", "Anjali", "beads", "Medium"), (48, 3, 8, "left", "Kabir", "stickers", "Medium"),
                                          (54, 7, 9, "of", "Meera", "stamps", "Hard"), (40, 5, 8, "left", "Rohit", "marbles", "Hard"),
                                          (45, 2, 5, "left", "Tanvi", "coins", "Medium"), (55, 3, 5, "of", "Irfan", "pencils", "Easy")]:
        out.append(fraction_of(N, a, b, mode, name, item, df))
    for n, d, s, df in [(84, 147, 3, "Hard"), (96, 156, 2, "Medium"), (135, 225, 5, "Hard"), (91, 143, 13, "Hard")]:
        if s == 13:
            continue
        out.append(lowest_terms(n, d, s, df))
    out.append(lowest_terms(112, 168, 2, "Medium"))
    for amount, unit, df in [(18, "hours", "Medium"), (45, "minutes", "Easy"), (16, "hours", "Medium"), (36, "minutes", "Medium")]:
        out.append(time_fraction(amount, unit, df))
    return out

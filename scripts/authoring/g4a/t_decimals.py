"""Grade 4 Decimal Fractions: new exam-style questions (writer A, Release 4.1).

Question types (modelled on the kinds the real papers ask, not their text or numbers):
  chain_sum        a chain of adding and taking away decimals (gather the pluses and the minuses)
  difference       the difference between two decimals with different numbers of places
  sum_extremes     the smallest and the greatest of decimals made of the same digits: their sum
  shift_product    one product is given; find a product whose decimal points have moved
  wrote_instead    a number written with its point in the wrong place: by how much was it off
  change_money     a bill of two or three prices paid with a note: the change
  mixed_to_decimal a mixed number such as 9 1/8 written as a decimal
  times_power      a decimal multiplied or divided by 10, 100 or 1000 (and the reverse)
  hours_decimal    hours and minutes written as hours with a decimal
  descending_sum   put decimals in descending order, then add two of them
"""
from fractions import Fraction as F

from lib import ASK, B, CIRC, FIG, GIVEN, GIVENM, LB, Q, UL, W, dec, money, pick, similar, slip

TOPIC = "gr4_decimals"


def D(s):
    return F(str(s))


def places(s):
    s = str(s)
    return len(s.split(".")[1]) if "." in s else 0


def pad(s, k):
    return dec(D(s), k)


def distinct(key, cands, k=3):
    kv = D(key.replace("₹", "").split(" ")[0])
    out, vals = [], {kv}
    for t, note in cands:
        if t is None or note is None:
            continue
        v = D(t.replace("₹", "").split(" ")[0])
        if v in vals or v <= 0:
            continue
        out.append((t, note))
        vals.add(v)
    assert len(out) >= k, (key, cands)
    return out[:k]


def sl(made, note, text=None, show=dec):
    """A wrong option from a named slip (lib.slip). text: the option exactly as printed, when it is
    not how `show` would print the slip's value (e.g. "12.720"); it must have that value."""
    t, n = slip(made, note, show)
    if text is not None:
        assert D(text.replace("₹", "").split(" ")[0]) == D(t.replace("₹", "").split(" ")[0]), (text, t, made)
        t = text
    return t, n


def check_it(v, total, aim):
    """A "Check it" note for a nearby number v that no named slip gives: v put back into a true sum."""
    return "Check it: %s = %s, not %s." % (v, dec(total), aim)


PLACE_NAME = {1: "tens", 0: "ones", -1: "tenths", -2: "hundredths", -3: "thousandths", -4: "ten-thousandths"}


def last_digit_slip(a, b, note_tail):
    """The slip of lining the numbers up by their last digit: the shorter number is read with its
    digits pushed right (6.7 under 8.05 is read as 0.67). (made, note) or None when the numbers
    have the same number of places."""
    k = max(places(a), places(b))
    if places(a) == places(b):
        return None
    sa = D(a) / 10 ** (k - places(a))
    sb = D(b) / 10 ** (k - places(b))
    short, as_ = (a, sa) if places(a) < places(b) else (b, sb)
    hi, lo = max(sa, sb), min(sa, sb)
    assert hi - lo == digits_only_sub(a, b)
    if hi == lo:
        return None
    return sl("%s − %s" % (dec(hi, k), dec(lo, k)),
              "That lines %s up by its last digit, as if it were %s: {sum}. %s" % (short, dec(as_, k), note_tail))


def column_slip_note(big, small):
    """The slip of taking the smaller digit from the bigger in every place: (made, note) or None."""
    k = max(places(big), places(small))
    sa, sb = pad(big, k).replace(".", ""), pad(small, k).replace(".", "")
    w = max(len(sa), len(sb))
    sa, sb = sa.rjust(w, "0"), sb.rjust(w, "0")
    terms, borrow = [], None
    for i, (x, y) in enumerate(zip(sa, sb)):
        e = w - 1 - i - k
        x, y = int(x), int(y)
        if abs(x - y):
            terms.append(dec(F(abs(x - y)) * F(10) ** e))
        if x < y:
            borrow = (e, x, y)
    if borrow is None or len(terms) < 2:
        return None
    e, x, y = borrow
    made = " + ".join(terms)
    assert D(_val(made)) == column_slip(big, small)
    return sl(made, "That takes the smaller digit from the bigger in every place: in the %s it does %d − %d = %d instead of borrowing. "
                    "Put together, {sum}. When the top digit is smaller, borrow." % (PLACE_NAME[e], y, x, y - x))


def _val(made):
    return sum(D(t) for t in made.split(" + "))


def digits_only_sub(a, b):
    """The slip of lining the numbers up by their last digit, not by the point."""
    k = max(places(a), places(b))
    ia, ib = int(str(a).replace(".", "")), int(str(b).replace(".", ""))
    v = abs(ia - ib)
    return F(v, 10 ** k)


def column_slip(a, b):
    """The slip of taking the smaller digit from the bigger in every column (no borrowing)."""
    k = max(places(a), places(b))
    sa, sb = pad(a, k).replace(".", ""), pad(b, k).replace(".", "")
    w = max(len(sa), len(sb))
    sa, sb = sa.rjust(w, "0"), sb.rjust(w, "0")
    v = int("".join(str(abs(int(x) - int(y))) for x, y in zip(sa, sb)))
    return F(v, 10 ** k)


# ── chain_sum ───────────────────────────────────────────────────────────────

def chain_sum(terms, diff):
    """terms: list of (sign, text); the first sign is '+'."""
    expr = " ".join((t if i == 0 else "%s %s" % (sg, t)) for i, (sg, t) in enumerate(terms))
    plus = [t for sg, t in terms if sg == "+"]
    minus = [t for sg, t in terms if sg == "−"]
    P, M = sum(D(t) for t in plus), sum(D(t) for t in minus)
    ans = P - M
    run = F(0)
    for sg, t in terms:
        run = run + D(t) if sg == "+" else run - D(t)
        assert run >= 0
    assert run == ans and ans > 0
    k = max(places(t) for _, t in terms)
    key = "ch" + expr
    text = pick(key, ["Solve: %s" % expr, "%s = ?" % expr, "Find the value of %s." % expr])
    flip = P - M + 2 * D(minus[-1])
    flipped = " ".join((t if i == 0 else "%s %s" % ("+" if i == len(terms) - 1 - terms[::-1].index(("−", minus[-1])) else sg, t))
                       for i, (sg, t) in enumerate(terms))
    took = ("%s = %s" % (" + ".join(minus), dec(M))) if len(minus) > 1 else minus[0]
    near = ans + F(1, 10 ** k)
    wrong = distinct(dec(ans), [sl(" + ".join(t for _, t in terms), "That adds every number: {sum}. The ones with a minus in front must be taken away."),
                                sl(flipped, "That adds %s instead of taking it away: {sum}. Look at the sign in front of each number." % minus[-1]),
                                sl(" + ".join(plus), "That adds only the numbers with a plus: {sum}. Take away %s too." % took),
                                (dec(near), check_it("%s + %s" % (dec(near), dec(M)), near + M, dec(P)))])
    assert D(_any_value(flipped)) == flip
    hints = ["Put the numbers being added in one group and the numbers being taken away in another.",
             "Add each group, then take the second total from the first. Keep the points in line.",
             similar([ans], "A similar one: 2.4 + 1.6 − 0.5 − 1.2 = 4.0 − 1.7 = 2.3.", "A similar one: 3.5 + 1.5 − 2.2 − 0.6 = 5.0 − 2.8 = 2.2.")]
    steps = [("Added: %s = %s." % (" + ".join(plus), dec(P)), ""), ("Taken away: %s = %s." % (" + ".join(minus), dec(M)), ""),
             ("%s − %s = %s." % (dec(P), dec(M), dec(ans)), "")]
    beats = [
        B("This is a long chain of adding and taking away. Here is a neat trick: collect the numbers we add in one group, and the numbers we take away in another.",
          GIVENM("q", expr)),
        ASK(key, "Which numbers are being taken away?", " and ".join(minus), [" and ".join(plus[:2]), " and ".join([plus[0], minus[0]])],
            "Look for the minus signs. There is a minus in front of %s." % " and in front of ".join(minus)),
        B("So %s %s taken away. The others, %s, are added." % (" and ".join(minus), "is" if len(minus) == 1 else "are", ", ".join(plus[:-1]) + " and " + plus[-1]),
          *[CIRC("q", "− %s" % t) for t in minus]),
        B("First the numbers we add. Together they make %s." % dec(P), W("p", "%s = %s" % (" + ".join(plus), dec(P)))),
        B("Next the numbers we take away. Together they make %s." % dec(M), W("m", "%s = %s" % (" + ".join(minus), dec(M))) if len(minus) > 1 else LB("m", "taken away: %s" % dec(M))),
        ASK(key + "r", "We have added %s in all, and we must take away %s in all. What is %s take away %s?" % (dec(P), dec(M), dec(P), dec(M)), dec(ans),
            [dec(ans + F(1, 10)), dec(P + M)], "Do it place by place, starting from the right, with the points in line."),
        B("%s take away %s is %s." % (dec(P), dec(M), dec(ans)), W("a", "%s − %s = %s" % (dec(P), dec(M), dec(ans)), "answer"), CIRC("a", dec(ans))),
        B("In a long chain, gather the pluses, gather the minuses, then subtract once. It is quicker, and there are fewer places to slip."),
    ]
    return Q("chain_sum", diff, text, dec(ans), wrong, "Yes! %s − %s = %s." % (dec(P), dec(M), dec(ans)), hints, steps, beats)


def _any_value(made):
    return slip(made, "{sum}")[1].split(" = ")[-1]


# ── difference ──────────────────────────────────────────────────────────────

def difference(a, b, style, diff):
    """a > b. style 'diff' (difference between) or 'more' (by how much is a greater than b)."""
    A, Bv = D(a), D(b)
    ans = A - Bv
    assert ans > 0
    k = max(places(a), places(b))
    up = F(-(-Bv.numerator // Bv.denominator))   # the next whole number above b
    assert up <= A and up > Bv
    j1, j2 = up - Bv, A - up
    assert j1 + j2 == ans
    key = "df%s_%s" % (a, b)
    if style == "diff":
        text = pick(key, ["What is the difference between %s and %s?" % (a, b), "Find the difference between %s and %s." % (a, b)])
        given = "Difference between %s and %s = ?" % (a, b)
    else:
        text = "By how much is %s greater than %s?" % (a, b)
        given = "By how much is %s greater than %s?" % (a, b)
    short = b if places(b) < k else a
    cands = [last_digit_slip(a, b, "Line up the points: %s = %s." % (short, pad(short, k))) or (None, None),
             column_slip_note(a, b) or (None, None),
             sl("%s + %s" % (a, b), "That adds the two numbers: {sum}. Difference means take away."),
             sl("%s + %s" % (dec(j1), dec(j2 + 1)), "That counts the jump from %s up to %s as %s, but it is %s: {sum}." % (dec(up), a, dec(j2 + 1), dec(j2))),
             (dec(ans - F(1, 10)), check_it("%s + %s" % (b, dec(ans - F(1, 10))), Bv + ans - F(1, 10), a)) if ans > F(1, 10) else (None, None)]
    wrong = distinct(dec(ans), cands)
    hints = ["Write both numbers with the same number of digits after the point, and line up the points.",
             "Take the smaller from the bigger, or count up from %s to %s." % (b, a),
             similar([ans], "A similar one: 6.05 − 4.8 = 6.05 − 4.80 = 1.25.", "A similar one: 8.04 − 5.7 = 8.04 − 5.70 = 2.34.")]
    steps = [("Write %s as %s so both have %d places." % (b if places(b) < k else a, pad(b if places(b) < k else a, k), k), ""),
             ("Count up: %s to %s is %s, and %s to %s is %s." % (pad(b, k), dec(up), dec(j1), dec(up), pad(a, k), dec(j2)), ""),
             ("%s − %s = %s." % (pad(a, k), pad(b, k), dec(ans)), "")]
    bar_total = 10
    fig = FIG("f", {"kind": "barModel", "bars": [{"segments": [{"units": bar_total, "label": str(a), "tone": "a"}]},
                                                 {"segments": [{"units": round(float(Bv / A) * bar_total, 3), "label": str(b), "tone": "b"},
                                                               {"units": round(bar_total - float(Bv / A) * bar_total, 3), "label": "?", "tone": "unknown"}]}]})
    beats = [
        B("We want the gap between %s and %s." % (a, b), GIVEN("q", given), fig),
        ASK(key, "Which sum tells us the gap?", "%s − %s" % (a, b), ["%s + %s" % (a, b), "%s × %s" % (a, b)],
            "The gap between two numbers is found by taking the smaller one away from the bigger one."),
    ]
    padded = []
    if places(a) < k:
        padded.append(W("e", "%s = %s" % (a, pad(a, k))))
    if places(b) < k:
        padded.append(W("e", "%s = %s" % (b, pad(b, k))))
    beats.append(B("Give both numbers %d digits after the point, so the points line up." % k, *padded, W("s", "%s − %s = ?" % (pad(a, k), pad(b, k)))))
    beats.append(ASK(key + "u", "Shopkeepers count up. How far is it from %s up to the next whole number, %s?" % (pad(b, k), dec(up)), dec(j1),
                     [dec(j1 + F(1, 10)), dec(1 - j1 + F(1, 10 ** k)) if dec(1 - j1 + F(1, 10 ** k)) != dec(j1) else dec(j1 + F(2, 10))],
                     "Look at the part after the point. It and the answer must make exactly 1 whole."))
    beats.append(B("From %s up to %s is %s. And from %s up to %s is %s more." % (pad(b, k), dec(up), dec(j1), dec(up), pad(a, k), dec(j2)),
                   W("u1", "%s + %s = %s" % (pad(b, k), dec(j1), dec(up))), W("u2", "%s + %s = %s" % (dec(up), dec(j2), pad(a, k)))))
    beats.append(B("Put the two jumps together: %s and %s make %s." % (dec(j1), dec(j2), dec(ans)), W("j", "%s + %s = %s" % (dec(j1), dec(j2), dec(ans))),
                   W("a", "%s − %s = %s" % (pad(a, k), pad(b, k), dec(ans)), "answer"), CIRC("a", dec(ans))))
    beats.append(B("Check by adding back: %s plus %s makes %s." % (pad(b, k), dec(ans), pad(a, k)), W("c", "%s + %s = %s" % (pad(b, k), dec(ans), pad(a, k)))))
    beats.append(B("Line up the points, fill the gaps with zeros, and the take-away is safe."))
    return Q("difference", diff, text, dec(ans), wrong, "Yes! %s − %s = %s." % (pad(a, k), pad(b, k), dec(ans)), hints, steps, beats)


# ── sum_extremes ────────────────────────────────────────────────────────────

def sum_extremes(nums, op, diff):
    vals = [D(x) for x in nums]
    assert len(set(vals)) == len(vals)
    g, s = max(vals), min(vals)
    gs, ss = nums[vals.index(g)], nums[vals.index(s)]
    ans = g + s if op == "+" else g - s
    k = max(places(x) for x in nums)
    key = "se" + ",".join(nums)
    srt = sorted(vals)
    word = "sum" if op == "+" else "difference"
    text = "What is the %s of the smallest and the greatest of these numbers: %s?" % (word, ", ".join(nums))
    s2, g2 = nums[vals.index(srt[1])], nums[vals.index(srt[-2])]
    other = "−" if op == "+" else "+"
    wrong = distinct(dec(ans), [sl("%s %s %s" % (gs, op, s2), "That uses %s as the smallest: {sum}. But %s is smaller: count the zeros after the point." % (s2, ss)),
                                sl("%s %s %s" % (g2, op, ss), "That uses %s as the greatest: {sum}. But %s is greater." % (g2, gs)),
                                sl("%s %s %s" % (gs, other, ss), "That %s: {sum}. The question asks for the %s." % ("takes away" if op == "+" else "adds", word)),
                                sl(" + ".join(nums), "That adds all the numbers: {sum}. Only the smallest and the greatest are needed.")])
    hints = ["Write every number with %d digits after the point, then compare." % k,
             "The more zeros straight after the point, the smaller the number.",
             similar([ans], "A similar one: of 0.045, 0.45, 4.5 and 0.0045, the smallest is 0.0045 and the greatest is 4.5.",
                     "A similar one: of 0.067, 0.67, 6.7 and 0.0067, the smallest is 0.0067 and the greatest is 6.7.")]
    steps = [("With %d places: %s." % (k, ", ".join(pad(x, k) for x in nums)), ""), ("Smallest %s, greatest %s." % (ss, gs), ""),
             ("%s %s %s = %s." % (pad(gs, k), op, pad(ss, k), dec(ans)), "")]
    beats = [
        B("Several numbers made from the same digits. We must find the smallest and the greatest, and then %s those two." % ("add" if op == "+" else "take one from the other"),
          GIVEN("q", ", ".join(nums)), GIVEN("q2", "Smallest %s greatest = ?" % op if op == "+" else "Greatest − smallest = ?")),
        B("The digits are the same each time, but they sit in different places. Let's give every number %d digits after the point." % k,
          FIG("f", {"kind": "table", "headers": ["Number", "Same places"], "rows": [[x, pad(x, k)] for x in nums]})),
        ASK(key, "Which number is the greatest?", gs, [x for x in nums if x != gs][:2], "%s has the biggest part before the point, or the first big digit after it." % gs),
        B("%s is the greatest. Do not judge a decimal by how long it is." % gs, UL("q", gs)),
        ASK(key + "s", "And which number is the smallest?", ss, [x for x in nums if x not in (ss, gs)][:2],
            "The more zeros there are straight after the point, the smaller the number."),
        B("The smallest is %s, and the greatest is %s. Now %s them with the points in line." % (ss, gs, "add" if op == "+" else "subtract"),
          W("s", "%s %s %s = %s" % (pad(gs, k), op, pad(ss, k), dec(ans)))),
        B("So the %s is %s." % (word, dec(ans)), W("a", "%s %s %s = %s" % (gs, op, ss, dec(ans)), "answer"), CIRC("a", dec(ans))),
        B("Same number of places first, then compare, then work it out."),
    ]
    return Q("sum_extremes", diff, text, dec(ans), wrong, "Yes! %s %s %s = %s." % (gs, op, ss, dec(ans)), hints, steps, beats)


# ── shift_product ───────────────────────────────────────────────────────────

def shift_product(x, y, x2, y2, diff):
    X, Y, X2, Y2 = D(x), D(y), D(x2), D(y2)
    P = X * Y
    ans = X2 * Y2
    k1, k2 = X2 / X, Y2 / Y
    for kk in (k1, k2):
        assert kk in (F(1, 1000), F(1, 100), F(1, 10), 10, 100, 1000)
    assert ans == P * k1 * k2
    key = "sp%s_%s_%s_%s" % (x, y, x2, y2)
    text = "If %s × %s = %s, then what is %s × %s?" % (x, y, dec(P), x2, y2)

    def grew(kk, new, old_):
        return ("%s is %d times as big as %s" % (new, kk, old_)) if kk > 1 else ("%s is %d times smaller than %s" % (new, 1 / kk, old_))

    tt = k1 * k2
    why = "%s and %s, so the product %s" % (grew(k1, x2, x), grew(k2, y2, y),
                                            "stays the same" if tt == 1 else ("is %d times as big" % tt) if tt > 1 else ("is %d times smaller" % (1 / tt)))

    def moved(v):
        if v == P:
            return (dec(P), "%s is the product we were given. The points have moved, so the answer moves too." % dec(P))
        e = v / P
        n_, sym, side = (e, "×", "right") if e > 1 else (1 / e, "÷", "left")
        pl = len(str(n_)) - 1
        assert F(10) ** pl == n_
        return sl("%s %s %d" % (dec(P), sym, n_), "That moves the point of %s %s place%s to the %s: {sum}. But %s." % (dec(P), {1: "one", 2: "two", 3: "three", 4: "four"}[pl], "" if pl == 1 else "s", side, why))

    wrong = distinct(dec(ans), [moved(ans * 10), moved(ans / 10), moved(ans * 100) if ans * 100 != P else moved(ans / 100), moved(P)])
    hints = ["The digits are the same, so only the decimal point moves.",
             "See how many times bigger or smaller each number has become.",
             similar([ans], "A similar one: if 23 × 14 = 322, then 2.3 × 1.4 = 3.22.", "A similar one: if 31 × 12 = 372, then 3.1 × 1.2 = 3.72.")]

    def how(kk):
        if kk > 1:
            return "%d times as big" % kk, "× %d" % kk
        return "%d times smaller" % (1 / kk), "÷ %d" % (1 / kk)

    w1, o1 = how(k1)
    w2, o2 = how(k2)
    mid = P * k1
    steps = [("%s is %s %s, so the product is %s %s." % (x2, w1.split(" ")[0] + " " + " ".join(w1.split(" ")[1:]), "as %s" % x if k1 > 1 else "than %s" % x, dec(P), o1), ""),
             ("%s %s = %s; then %s is %s %s." % (dec(P), o1, dec(mid), y2, w2, "as %s" % y if k2 > 1 else "than %s" % y), ""),
             ("So %s %s = %s." % (dec(mid), o2, dec(ans)), "")]
    choices1 = [w1] + [c for c in ("10 times as big", "100 times as big", "10 times smaller", "100 times smaller") if c != w1][:2]
    choices2 = [w2] + [c for c in ("10 times as big", "100 times as big", "10 times smaller", "100 times smaller") if c != w2][:2]
    beats = [
        B("We are told that %s times %s is %s. Now we want %s times %s. Good news: we do not need to multiply at all." % (x, y, dec(P), x2, y2),
          GIVENM("q", "%s × %s = %s" % (x, y, dec(P))), GIVENM("q2", "%s × %s = ?" % (x2, y2))),
        B("Look at the digits. They are the same in both. Only the decimal points have moved. So we just have to find where the answer's point goes.",
          UL("q", x), UL("q2", x2)),
        ASK(key, "Compare %s with %s. What has happened?" % (x2, x), w1, choices1[1:], "Count how many places each digit has moved. Each place is ten times."),
        B("So the product becomes %s. %s %s is %s." % (w1, dec(P), "times %d" % k1 if k1 > 1 else "divided by %d" % (1 / k1), dec(mid)),
          W("a1", "%s %s = %s" % (dec(P), o1, dec(mid)))),
        ASK(key + "b", "Now compare %s with %s. What has happened?" % (y2, y), w2, choices2[1:], "Count how many places each digit has moved. Each place is ten times.",
            UL("q", y), UL("q2", y2)),
        B("So it becomes %s again. %s %s is %s." % (w2, dec(mid), "times %d" % k2 if k2 > 1 else "divided by %d" % (1 / k2), dec(ans)),
          W("a2", "%s %s = %s" % (dec(mid), o2, dec(ans)))),
        B("So %s times %s is %s." % (x2, y2, dec(ans)), W("a", "%s × %s = %s" % (x2, y2, dec(ans)), "answer"), CIRC("a", dec(ans))),
        B("Same digits, so just track how the points moved, one number at a time."),
    ]
    return Q("shift_product", diff, text, dec(ans), wrong, "Yes! %s × %s = %s." % (x2, y2, dec(ans)), hints, steps, beats)


# ── wrote_instead ───────────────────────────────────────────────────────────

def wrote_instead(a, b, diff):
    """Should have written a; wrote b (the same digits with the point moved)."""
    A, Bv = D(a), D(b)
    big, small = (a, b) if A > Bv else (b, a)
    Bg, Sm = D(big), D(small)
    ans = Bg - Sm
    k = max(places(a), places(b))
    Wn = F(-(-Sm.numerator // Sm.denominator))   # the whole number just above the smaller
    assert Wn <= Bg and Wn > Sm
    t = Bg - Wn
    back = Wn - Sm
    assert t + back == ans
    key = "wi%s_%s" % (a, b)
    text = pick(key, ["Instead of writing %s, a student wrote %s. By how much was his number off?" % (a, b),
                      "Meena should have written %s, but she wrote %s. What is the difference between the two numbers?" % (a, b)])
    wrong = distinct(dec(ans), [sl("%s + %s" % (big, small), "That adds the two numbers: {sum}. How far off means take one from the other."),
                                last_digit_slip(big, small, "Line them up by the decimal point.") or (None, None),
                                column_slip_note(big, small) or (None, None),
                                sl("%s − %s" % (big, dec(Wn)), "That takes away %s and stops: {sum}. But %s is %s less than %s, so give back the %s taken too much."
                                   % (dec(Wn), small, dec(back), dec(Wn), dec(back)))])
    hints = ["How far off means the difference between the two numbers.",
             "Give both numbers the same number of digits after the point, then subtract.",
             similar([ans], "A similar one: 6.4 instead of 0.64 is off by 6.40 − 0.64 = 5.76.", "A similar one: 7.3 instead of 0.73 is off by 7.30 − 0.73 = 6.57.")]
    steps = [("Write %s as %s." % (big, pad(big, k)), ""), ("%s − %s = %s, and add back %s − %s = %s." % (pad(big, k), dec(Wn), dec(t), dec(Wn), small, dec(back)), ""),
             ("%s + %s = %s, so it was off by %s." % (dec(t), dec(back), dec(ans), dec(ans)), "")]
    beats = [
        B("Someone should have written %s, but wrote %s. By how much was the number off?" % (a, b), GIVEN("q", "Wrote %s instead of %s. Off by = ?" % (b, a))),
        ASK(key, "How do we find how far apart the two numbers are?", "%s − %s" % (big, small), ["%s + %s" % (big, small), "%s ÷ %s" % (big, small)],
            "How far off means the difference between them. We take the smaller number away from the bigger one."),
        B("Write %s as %s, so both numbers have %d digits after the point." % (big, pad(big, k), k) if places(big) < k else "Both numbers have %d digits after the point. Line up the points." % k,
          *([W("e", "%s = %s" % (big, pad(big, k)))] if places(big) < k else []), W("s", "%s − %s = ?" % (pad(big, k), pad(small, k)))),
        ASK(key + "w", "Here is a clever way. %s is nearly %s, so take away %s first. That gives %s. But how much too much did we take?" % (pad(small, k), dec(Wn), dec(Wn), dec(t)),
            dec(back), [pad(small, k), dec(back * 10) if back * 10 < 1 else dec(back + F(1, 10))],
            "%s is just %s less than %s. So we took away %s too much." % (pad(small, k), dec(back), dec(Wn), dec(back)), W("v1", "%s − %s = %s" % (pad(big, k), dec(Wn), dec(t)))),
        B("We took %s too much, so we give it back. %s and %s make %s." % (dec(back), dec(t), dec(back), dec(ans)), W("v2", "%s + %s = %s" % (dec(t), dec(back), dec(ans)))),
        B("So the number was off by %s." % dec(ans), W("a", "%s − %s = %s" % (pad(big, k), pad(small, k), dec(ans)), "answer"), CIRC("a", dec(ans))),
        B("Check: %s plus %s makes %s. It works." % (pad(small, k), dec(ans), pad(big, k)), W("c", "%s + %s = %s" % (pad(small, k), dec(ans), pad(big, k)))),
        B("A point in another place makes a big difference. Always line up the points before you subtract."),
    ]
    return Q("wrote_instead", diff, text, dec(ans), wrong, "Yes! %s − %s = %s." % (pad(big, k), pad(small, k), dec(ans)), hints, steps, beats)


# ── change_money ────────────────────────────────────────────────────────────

def change_money(name, items, note, diff):
    """items: list of (thing, price text). note: the note paid with (whole rupees)."""
    prices = [D(p) for _, p in items]
    bill = sum(prices)
    ans = note - bill
    assert ans > 0 and bill + ans == note
    key = "cm%s%s" % (name, note)
    things = ", ".join("a %s for %s" % (t, money(D(p))) for t, p in items[:-1]) + " and a %s for %s" % (items[-1][0], money(D(items[-1][1])))
    text = "%s buys %s. She pays with a %s note. How much change does she get?" % (name, things, money(note)) if name in ("Tara", "Meena", "Riya", "Kavya", "Anjali") else \
        "%s buys %s. He pays with a %s note. How much change does he get?" % (name, things, money(note))
    up = F(-(-bill.numerator // bill.denominator))
    j1, j2 = up - bill, note - up
    assert j1 + j2 == ans
    some = prices[:-1]
    part = " + ".join(dec(p, 2) for p in some)
    part_sum = sum(some)
    near = ans - j1 + (1 - j1)
    wrong = distinct(money(ans), [sl(" + ".join(dec(p, 2) for p in prices), "That is the bill: {sum}. The change is what comes back from the %s note." % money(note), show=money),
                                  sl("%s + %s" % (dec(j1, 2), j2 + 1), "That counts the jump from %s up to %s as %s, but it is %s: {sum}." % (money(up), money(note), money(j2 + 1), money(j2)), show=money)
                                  if j1 else (None, None),
                                  sl("%d − %s" % (note, dec(part_sum, 2)), "That leaves out the %s: %s{sum}. Add up every item first."
                                     % (items[-1][0], ("%s = %s, and " % (part, dec(part_sum, 2))) if len(some) > 1 else ""), show=money),
                                  (money(near), check_it("%s + %s" % (dec(bill, 2), dec(near, 2)), bill + near, note)) if j1 and (1 - j1) != j1 else (None, None)])
    hints = ["First add up the whole bill.",
             "Then take the bill away from %s. Counting up from the bill is a quick way." % money(note),
             similar([ans], "A similar one: items of ₹23.50 and ₹14.25 make ₹37.75; from ₹50 the change is ₹12.25.",
                     "A similar one: items of ₹31.50 and ₹12.25 make ₹43.75; from ₹50 the change is ₹6.25.")]
    steps = [("Bill: %s = %s." % (" + ".join(money(p) for p in prices), money(bill)), ""),
             ("Count up: %s to %s is %s, and %s to %s is %s." % (money(bill), money(up), money(j1), money(up), money(note), money(j2)), ""),
             ("Change: %s − %s = %s." % (money(note), money(bill), money(ans)), "")]
    pl = " + ".join(dec(p, 2) for p in prices)
    beats = [
        B("%s buys %d things and pays with a %d rupee note. We want the change." % (name, len(items), note),
          GIVEN("q", "%s. Pays %s." % (" + ".join(money(D(p)) for _, p in items), money(note))), GIVEN("q2", "Change = ?")),
        ASK(key, "What must we find first?", "the total bill", ["%s − %s" % (note, dec(prices[0], 2)), "the dearest item"],
            "Change is what is left after the whole bill is paid. So first we need the whole bill."),
        B("Add the prices with the points in line. The bill is %s rupees." % dec(bill, 2), W("b", "%s = %s" % (pl, dec(bill, 2))),
          {"op": "note", "line": "b", "target": {"text": dec(bill, 2), "nth": pl.count(dec(bill, 2)) + 1}, "text": "the bill", "place": "below"}),
        ASK(key + "c", "Now how do we find the change?", "%d − %s" % (note, dec(bill, 2)), ["%d + %s" % (note, dec(bill, 2)), "%s − %s" % (dec(bill, 2), dec(prices[0], 2))],
            "The change is what is left of the %d rupees after the bill is paid. So we take the bill away from %d." % (note, note)),
        B("Count up from the bill. From %s to %s is %s. From %s to %d is %s. So the change is %s." % (dec(bill, 2), dec(up), dec(j1, 2), dec(up), note, dec(j2), dec(ans, 2)),
          W("u1", "%s + %s = %s" % (dec(bill, 2), dec(j1, 2), dec(up))), W("u2", "%s + %s = %d" % (dec(up), dec(j2), note)),
          W("a", "%s − %s = %s" % (dec(note, 2), dec(bill, 2), dec(ans, 2)), "answer"), CIRC("a", dec(ans, 2))),
        B("Check: the bill, %s, plus the change, %s, makes exactly %d." % (dec(bill, 2), dec(ans, 2), note), W("c", "%s + %s = %d" % (dec(bill, 2), dec(ans, 2), note))),
        B("Two steps for change: add up the bill, then take it from the money paid."),
    ]
    return Q("change_money", diff, text, money(ans), wrong, "Yes! The bill is %s, so the change is %s." % (money(bill), money(ans)), hints, steps, beats)


# ── mixed_to_decimal ────────────────────────────────────────────────────────

def mixed_to_decimal(w, n, d, diff):
    x = F(n, d)
    assert x < 1 and x.denominator == d
    p = next(k for k in (1, 2, 3) if (10 ** k) % d == 0)
    m = 10 ** p // d
    top = n * m
    ans = w + x
    assert F(top, 10 ** p) == x
    key = "md%d_%d_%d" % (w, n, d)
    text = pick(key, ["Express %d %d/%d as a decimal." % (w, n, d), "Write %d %d/%d as a decimal fraction." % (w, n, d)])
    td = "%d.%d%d" % (w, n, d)
    wrong = distinct(dec(ans), [sl("%d + 0.%d%d" % (w, n, d), "That writes the %d and the %d straight after the point: {sum}. But %d/%d means %d ÷ %d." % (n, d, n, d, n, d), text=td),
                                sl("%d ÷ %d" % (n, d), "That is only the fraction part: {sum}. Put back the %d wholes." % w),
                                sl("%d + %s" % (w, dec(x / 10)), "That gives the fraction part one place too many: {sum}. But %d/%d is %s, not %s." % (n, d, dec(x), dec(x / 10))),
                                sl("%d + %d ÷ %d" % (w, n + 1, d), "That uses %d/%d instead of %d/%d: {sum}." % (n + 1, d, n, d)) if n + 1 < d else (None, None)])
    hints = ["The whole number stays. Only the fraction part needs changing.",
             "Make the bottom 10, 100 or 1000 by multiplying the top and the bottom by the same number.",
             similar([ans], "A similar one: 4 3/8 = 4 + 375/1000 = 4.375.", "A similar one: 6 3/5 = 6 + 6/10 = 6.6.")]
    steps = [("%d × %d = %d, so %d/%d = %d/%d." % (d, m, 10 ** p, n, d, top, 10 ** p), ""), ("%d/%d = %s." % (top, 10 ** p, dec(x)), ""),
             ("So %d %d/%d = %d + %s = %s." % (w, n, d, w, dec(x), dec(ans)), "")]
    beats = [
        B("We want to write %d and %s as a decimal." % (w, "%d over %d" % (n, d)), GIVEN("q", "Write %d %d/%d as a decimal" % (w, n, d)),
          *([FIG("f", {"kind": "fractionBars", "bars": [{"parts": d, "shaded": n, "label": "%d/%d" % (n, d)}], "note": "%d wholes and this %d/%d" % (w, n, d)})] if d <= 24 else [])),
        B("The %d wholes stay just as they are. Only the fraction part has to be changed." % w, UL("q", "%d/%d" % (n, d))),
        ASK(key, "Let's make the bottom %d. %d times what makes %d?" % (10 ** p, d, 10 ** p), m, [m * 10 if m * 10 != 10 ** p else m + 1, 10 ** p - d],
            "Use the %d times table: %d times %d makes exactly %d." % (d, d, m, 10 ** p), W("m", "%d × ? = %d" % (d, 10 ** p))),
        B("So multiply the top and the bottom by %d. %s is %d over %d." % (m, "%d over %d" % (n, d), top, 10 ** p),
          W("f1", "%d/%d = %d/%d" % (n, d, top, 10 ** p)), {"op": "note", "line": "f1", "target": {"text": "%d/%d" % (n, d)}, "text": "× %d top and bottom" % m, "place": "below"}),
        ASK(key + "d", "How do we write %d over %d as a decimal?" % (top, 10 ** p), dec(x), [dec(x * 10), dec(x / 10)],
            "%d over %d takes %d digit%s after the point." % (top, 10 ** p, p, "s" if p > 1 else "")),
        B("Now put the %d wholes back. %d and %s make %s." % (w, w, dec(x), dec(ans)), W("s", "%d + %s = %s" % (w, dec(x), dec(ans))),
          LB("a", "%d %d/%d = %s" % (w, n, d, dec(ans)), "answer"), CIRC("a", dec(ans))),
        B("The trap is to write the top and the bottom straight after the point. A fraction is a division, so we have to work it out."),
    ]
    return Q("mixed_to_decimal", diff, text, dec(ans), wrong, "Yes! %d/%d = %s, so the answer is %s." % (n, d, dec(x), dec(ans)), hints, steps, beats)


# ── times_power ─────────────────────────────────────────────────────────────

def times_power(x, op, p, diff, reverse=False):
    """x op 10^p = ?  (op '×' or '÷'). reverse: '□ × 10^p = x', find □."""
    X = D(x)
    n = 10 ** p
    if reverse:
        assert op == "×"
        ans = X / n
        text = "□ × %d = %s. Which number goes in the box?" % (n, x)
        given = "□ × %d = %s" % (n, x)
    else:
        ans = X * n if op == "×" else X / n
        text = pick("tp%s%s%d" % (x, op, p), ["%s %s %d = ?" % (x, op, n), "What is %s %s %d?" % (x, op, n)])
        given = "%s %s %d = ?" % (x, op, n)
    key = "tp%s%s%d%s" % (x, op, p, reverse)
    left = (op == "×") != reverse   # the digits move left (number grows) when multiplying
    other = X / n if (op == "×" and not reverse) else X * n
    def power_slip(v, tail):
        e = v / X
        n_, sym = (e, "×") if e > 1 else (1 / e, "÷")
        return sl("%s %s %d" % (x, sym, n_), tail)

    wrong = distinct(dec(ans), [power_slip(other, "That moves the point the other way: {sum}. %s." % ("Multiplying makes a number bigger" if left else "Dividing makes a number smaller")
                                           if not reverse else "That multiplies %s by %d: {sum}. The box times %d gives %s, so the box is smaller than %s." % (x, n, n, x, x)),
                                power_slip(ans / 10 if left else ans * 10, "That moves the point one place too few: {sum}. But %d has %d zeros: move %d places." % (n, p, p)),
                                power_slip(ans * 10 if left else ans / 10, "That moves the point one place too many: {sum}. But %d has %d zeros: move %d places." % (n, p, p))])
    hints = ["%d has %d zeros." % (n, p),
             "Multiplying by %d moves every digit %d places to the left; dividing moves them %d places to the right." % (n, p, p),
             similar([ans], "A similar one: 0.046 × 100 = 4.6, and 4.6 ÷ 100 = 0.046.", "A similar one: 0.073 × 100 = 7.3, and 7.3 ÷ 100 = 0.073.")]
    seq = [X]
    for _ in range(p):
        seq.append(seq[-1] * 10 if left else seq[-1] / 10)
    if reverse:
        seq = [X]
        for _ in range(p):
            seq.append(seq[-1] / 10)
    assert seq[-1] == ans
    steps = [("%d has %d zeros, so every digit moves %d places to the %s." % (n, p, p, "left" if left and not reverse else "right"), ""),
             ("One place at a time: %s." % ", then ".join(dec(v) for v in seq), ""),
             ("So the answer is %s." % dec(ans), "")]
    if reverse:
        steps[0] = ("The box times %d is %s, so the box is %s ÷ %d." % (n, x, x, n), "")
    beats = [B(("We multiply the decimal %s by %d." % (x, n)) if op == "×" and not reverse else ("We divide %s by %d." % (x, n)) if not reverse else
               "A number times %d gives %s. To find it, we undo the times: we divide %s by %d." % (n, x, x, n), GIVEN("q", given) if reverse else GIVENM("q", given))]
    beats.append(ASK(key, "%d has %d zeros. So what does %s by %d do to the digits?" % (n, p, "dividing" if (op == "÷" or reverse) else "multiplying", n),
                     "moves them %d places %s" % (p, "left" if left and not reverse else "right"),
                     ["moves them %d places %s" % (p, "right" if left and not reverse else "left"), "moves them %d place%s %s" % (p - 1 if p > 1 else p + 1, "" if p - 1 == 1 else "s",
                                                                                                                             "left" if left and not reverse else "right")],
                     "%s makes a number %s, so the digits move %s, one place for each zero." % ("Dividing" if (op == "÷" or reverse) else "Multiplying",
                                                                                                "smaller" if (op == "÷" or reverse) else "bigger", "right" if (op == "÷" or reverse) else "left")))
    sym = "÷" if (op == "÷" or reverse) else "×"
    for i in range(p):
        a_, b_ = seq[i], seq[i + 1]
        beats.append(B("One place at a time. %s becomes %s." % (dec(a_), dec(b_)), W("s%d" % i, "%s %s 10 = %s" % (dec(a_), sym, dec(b_)))))
    beats.append(B("So the answer is %s." % dec(ans), W("a", ("%s × %d = %s" % (dec(ans), n, x)) if reverse else ("%s %s %d = %s" % (x, op, n, dec(ans))), "answer"), CIRC("a", dec(ans))))
    beats.append(B("Look at the digits: the same digits in the same order. Only their places have changed."))
    if len(beats) < 6:
        beats.insert(1, B("The digits will not change. Only the decimal point moves, one place for each zero."))
    return Q("times_power", diff, text, dec(ans), wrong, "Yes! %s." % (("%s × %d = %s" % (dec(ans), n, x)) if reverse else ("%s %s %d = %s" % (x, op, n, dec(ans)))),
             hints, steps, beats)


# ── hours_decimal ───────────────────────────────────────────────────────────

def hours_decimal(h, m, diff):
    x = F(m, 60)
    ans = h + x
    dec(ans)   # asserts a finite decimal
    g = next(k for k in (30, 20, 15, 12, 10, 6, 5, 4, 3, 2) if m % k == 0 and 60 % k == 0 and (60 // k) in (2, 4, 5, 10, 20))
    a, b = m // g, 60 // g
    assert F(a, b) == x
    key = "hd%d_%d" % (h, m)
    text = pick(key, ["Express %d hours %d minutes in hours, as a decimal." % (h, m), "Write %d hours %d minutes as hours with a decimal." % (h, m)])
    hrs = lambda v: dec(v) + " hours"
    wrong = distinct(dec(ans) + " hours", [sl("%d + 0.%02d" % (h, m), "That puts the %d minutes straight after the point: {sum}. An hour has 60 minutes, not 100." % m,
                                              text="%d.%02d hours" % (h, m)),
                                           sl("%d + %d ÷ 60" % (h, 60 - m), "That uses the minutes still to go in the hour, %d, not the %d minutes: {sum}." % (60 - m, m), show=hrs),
                                           sl("%d + %s" % (h, dec(x / 10)), "That makes the part of an hour 10 times too small: {sum}. But %d minutes is %d ÷ 60 = %s of an hour." % (m, m, dec(x)), show=hrs),
                                           sl("%d + 1 + %s" % (h, dec(x)), "That counts one hour too many: {sum}. There are %d whole hours." % h, show=hrs)])
    hints = ["1 hour = 60 minutes, so %d minutes is %d/60 of an hour." % (m, m),
             "Simplify the fraction, then change it to a decimal.",
             similar([ans], "A similar one: 2 hours 15 minutes = 2 + 15/60 = 2 + 1/4 = 2.25 hours.", "A similar one: 3 hours 30 minutes = 3 + 30/60 = 3.5 hours.")]
    steps = [("%d minutes = %d/60 of an hour = %d/%d." % (m, m, a, b), ""), ("%d/%d = %s." % (a, b, dec(x)), ""),
             ("So %d hours %d minutes = %s hours." % (h, m, dec(ans)), "")]
    q10 = 10 ** next(k for k in (1, 2) if (10 ** k) % b == 0)
    beats = [
        B("We have %d hours and %d minutes. We want to write it as hours only, using a decimal." % (h, m), GIVEN("q", "%d hours %d minutes = ? hours" % (h, m))),
        ASK(key, "The %d whole hours stay as %d. How many minutes make one whole hour?" % (h, h), 60, [100, 10],
            "Think of a clock. The minute hand goes all the way round in 60 minutes, and that is one hour."),
        B("That is the trap in this question. Minutes are parts of 60, not parts of 100. So we cannot just put the %d after the point." % m,
          LB("h", "1 hour = 60 minutes"), UL("h", "60")),
        B("%d minutes is %d out of 60 of an hour. Let's make that fraction simpler. Divide the top and the bottom by %d." % (m, m, g),
          W("f", "%d/60 = %d/%d" % (m, a, b)), {"op": "note", "line": "f", "target": {"text": "%d/60" % m}, "text": "÷ %d" % g, "place": "below"}),
        ASK(key + "d", "What is %d over %d as a decimal?" % (a, b), dec(x), ["0.%02d" % m if "0.%02d" % m != dec(x) else dec(x / 10), dec(x / 10) if dec(x / 10) != "0.%02d" % m else dec(x + F(1, 10))],
            "Change it to tenths or hundredths: multiply the top and the bottom by the same number."),
        B("%d over %d is %d over %d, which is %s. Now put the %d whole hours back: %d and %s make %s." % (a, b, a * q10 // b, q10, dec(x), h, h, dec(x), dec(ans)),
          W("d", "%d/%d = %d/%d = %s" % (a, b, a * q10 // b, q10, dec(x))), W("s", "%d + %s = %s" % (h, dec(x), dec(ans)))),
        B("So %d hours %d minutes is %s hours." % (h, m, dec(ans)), LB("a", "%d hours %d minutes = %s hours" % (h, m, dec(ans)), "answer"), CIRC("a", "%s hours" % dec(ans))),
        B("Check: %s of 60 minutes is %d minutes. It fits." % (dec(x), m), W("c", "%s × 60 = %d" % (dec(x), m))),
    ]
    return Q("hours_decimal", diff, text, dec(ans) + " hours", wrong, "Yes! %d/60 = %s, so it is %s hours." % (m, dec(x), dec(ans)), hints, steps, beats)


# ── descending_sum ──────────────────────────────────────────────────────────

def descending_sum(nums, i, j, diff):
    """Descending order; add the ith and the jth (1-based)."""
    vals = [D(x) for x in nums]
    assert len(set(vals)) == len(vals)
    order = [x for _, x in sorted(zip(vals, nums), reverse=True)]
    a_, b_ = order[i - 1], order[j - 1]
    ans = D(a_) + D(b_)
    k = max(places(x) for x in nums)
    key = "ds" + ",".join(nums)
    ordw = {1: "1st", 2: "2nd", 3: "3rd", 4: "4th", 5: "5th"}
    by_len = sorted(nums, key=lambda s: (len(s), s), reverse=True)   # the slip: longest looks biggest
    asc = list(reversed(order))
    swap = "That adds the %s number instead of the %s: {sum}. Count along the ordered list again."
    wrong = distinct(dec(ans), [sl("%s + %s" % (asc[i - 1], asc[j - 1]), "That counts from the smallest end: {sum}. Descending means biggest first."),
                                sl("%s + %s" % (order[i - 1], order[j]), swap % (ordw[j + 1], ordw[j])) if j < len(order) else (None, None),
                                sl("%s + %s" % (order[i - 1], order[j - 2]), swap % (ordw[j - 1], ordw[j])) if j - 2 != i - 1 else (None, None),
                                sl("%s + %s" % (by_len[i - 1], by_len[j - 1]), "That orders the numbers by how long they are: {sum}. Compare them with the same number of places instead."),
                                sl("%s + %s" % (order[i], order[j - 1]), swap % (ordw[i + 1], ordw[i])) if i != j - 1 else (None, None),
                                sl("%s + %s" % (order[i - 2], order[j - 1]), swap % (ordw[i - 1], ordw[i])) if i > 1 else (None, None)])
    text = "Arrange %s in descending order. What is the sum of the %s and the %s numbers?" % (", ".join(nums), ordw[i], ordw[j])
    hints = ["Write every number with %d digits after the point." % k, "Descending means from the biggest to the smallest.",
             similar([ans], "A similar one: 0.5, 0.05, 0.55 in descending order is 0.55, 0.5, 0.05.", "A similar one: 0.7, 0.07, 0.77 in descending order is 0.77, 0.7, 0.07.")]
    steps = [("With %d places: %s." % (k, ", ".join(pad(x, k) for x in nums)), ""), ("Descending: %s." % ", ".join(order), ""),
             ("%s + %s = %s." % (a_, b_, dec(ans)), "")]
    tails = [pad(x, k).split(".")[1].lstrip("0") or "0" for x in order]
    beats = [
        B("There are two jobs here. First we put %d decimals in descending order. Then we add the %s and the %s." % (len(nums), ordw[i], ordw[j]),
          GIVEN("q", ", ".join(nums)), GIVEN("q2", "Descending order. %s + %s = ?" % (ordw[i], ordw[j]))),
        B("The numbers have different lengths, and that can fool us. So we give every one %d digits after the point." % k,
          FIG("f", {"kind": "table", "headers": ["Number", "Same places"], "rows": [[x, pad(x, k)] for x in nums]})),
        ASK(key, "Descending means biggest first. Which number is the biggest?", order[0], [x for x in nums if x != order[0]][:2],
            "Compare the digits straight after the point first; the biggest there wins."),
        B("Now read the parts after the point as whole numbers, all with %d places: %s." % (k, ", ".join(tails)),
          LB("k", "%s: %s" % ({1: "tenths", 2: "hundredths", 3: "thousandths", 4: "ten-thousandths"}[k], ", ".join(tails))), LB("o", ", ".join(order))),
        ASK(key + "k", "Count along our ordered line. Which number is %s?" % ordw[j], b_, [x for x in order if x not in (b_, a_)][:2],
            "Count them off from the biggest: %s." % ", ".join("%s is %s" % (x, ordw[n + 1]) for n, x in enumerate(order[:j]))),
        B("The %s is %s and the %s is %s." % (ordw[i], a_, ordw[j], b_), UL("o", a_), UL("o", b_)),
        B("Now add them with the points in line.", W("s", "%s + %s = %s" % (pad(a_, k), pad(b_, k), dec(ans)))),
        B("So the sum of the %s and the %s is %s." % (ordw[i], ordw[j], dec(ans)), W("a", "%s + %s = %s" % (a_, b_, dec(ans)), "answer"), CIRC("a", dec(ans))),
        B("When decimals have different lengths, write them all with the same number of places before you compare."),
    ]
    return Q("descending_sum", diff, text, dec(ans), wrong, "Yes! %s + %s = %s." % (a_, b_, dec(ans)), hints, steps, beats)


def items():
    out = []
    for terms, d in [([("+", "3.6"), ("+", "2.7"), ("−", "1.8"), ("+", "4.3"), ("−", "2.5")], "Medium"),
                     ([("+", "12.45"), ("−", "3.6"), ("+", "5.25"), ("−", "7.8")], "Hard"),
                     ([("+", "8.4"), ("−", "2.9"), ("+", "1.6"), ("−", "3.1")], "Easy"),
                     ([("+", "15.06"), ("+", "4.94"), ("−", "6.75"), ("−", "2.25")], "Hard"),
                     ([("+", "6.2"), ("−", "1.5"), ("+", "2.8"), ("−", "4.7"), ("+", "0.9")], "Hard")]:
        out.append(chain_sum(terms, d))
    for a, b, st, d in [("8.05", "6.7", "diff", "Medium"), ("12.3", "4.56", "diff", "Hard"), ("10", "4.725", "more", "Hard"),
                        ("7.4", "2.63", "more", "Easy"), ("15.02", "9.8", "diff", "Hard")]:
        out.append(difference(a, b, st, d))
    for nums, op, d in [(["0.046", "4.6", "0.0046", "0.46"], "+", "Medium"), (["5.08", "0.508", "50.8", "0.0508"], "+", "Medium"),
                        (["0.37", "3.07", "0.037", "3.7"], "−", "Hard"), (["0.9", "0.09", "0.909", "0.099"], "+", "Hard")]:
        out.append(sum_extremes(nums, op, d))
    for x, y, x2, y2, d in [("0.36", "524", "3.6", "5.24", "Medium"), ("2.7", "48", "0.27", "4.8", "Hard"), ("0.65", "312", "6.5", "31.2", "Medium"),
                            ("1.25", "36", "12.5", "0.36", "Hard"), ("0.84", "75", "8.4", "7.5", "Medium")]:
        out.append(shift_product(x, y, x2, y2, d))
    for a, b, d in [("8.6", "0.86", "Medium"), ("0.52", "5.2", "Hard"), ("7.35", "0.735", "Hard"), ("6.9", "0.69", "Medium")]:
        out.append(wrote_instead(a, b, d))
    for name, items_, note, d in [("Kabir", [("notebook", "28.75"), ("pen", "12.50")], 50, "Medium"),
                                  ("Tara", [("bag", "136.50"), ("bottle", "48.25"), ("lunch box", "72.75")], 500, "Medium"),
                                  ("Arjun", [("kite", "17.25"), ("spool of thread", "23.50")], 100, "Medium"),
                                  ("Meena", [("book", "64.75"), ("pencil box", "38.50"), ("ruler", "9.25")], 200, "Hard"),
                                  ("Irfan", [("ball", "45.50"), ("cap", "76.25")], 200, "Easy")]:
        out.append(change_money(name, items_, note, d))
    for w, n, d, df in [(7, 3, 8, "Medium"), (12, 7, 20, "Medium"), (5, 9, 25, "Hard"), (3, 7, 40, "Hard")]:
        out.append(mixed_to_decimal(w, n, d, df))
    for x, op, p, d, rev in [("0.0428", "×", 2, "Easy", False), ("36.5", "÷", 3, "Medium", False), ("4.09", "×", 3, "Easy", False), ("2.6", "×", 3, "Hard", True)]:
        out.append(times_power(x, op, p, d, reverse=rev))
    for h, m, d in [(6, 36, "Medium"), (3, 48, "Medium"), (9, 15, "Easy"), (4, 21, "Hard")]:
        out.append(hours_decimal(h, m, d))
    for nums, i, j, d in [(["0.0084", "0.312", "0.093", "0.08", "0.009"], 1, 4, "Hard"),
                          (["0.506", "0.0506", "0.56", "0.065", "0.6"], 2, 4, "Medium"),
                          (["1.02", "1.2", "1.002", "1.22", "1.202"], 1, 3, "Medium")]:
        out.append(descending_sum(nums, i, j, d))
    return out

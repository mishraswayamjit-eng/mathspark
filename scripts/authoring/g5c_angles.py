"""Grade 5 Angles & Lines: exam-level Medium and Hard questions (round two, G5C), computed here.

Types: angles on a straight line with a letter, angles at a point with a letter, crossing
lines (vertically opposite and next-door angles), complement and supplement chains, parallel
lines crossed by a third line, angles that are so many times each other or in a ratio,
quadrilateral angle sums, clock-hand angles, turns and directions, and the angle a clock hand
turns through. Modelled on the kinds of question the IPM Grade 5 paper asks, never on its
wording or numbers.

Each type function draws clean numbers, computes the answer exactly (Fraction where a clock's
hour hand moves half a degree a minute), re-derives it a second way with need(), and builds
each wrong choice as a slip (text, note, calc): `calc` is the slip's arithmetic written with
the question's numbers, recomputed from the string by the build (examlib.strict_problems).

Living Maths: the letter questions ask for the letter itself ("What is the value of x?") and
their lessons write one equation in x, then solve it line by line with a check value, so the
equations board (flow, open to gr5_angles) can animate them. The "one is k times the other"
questions draw the two angles on a line (or in a right angle) labelled "x" and "kx", the
geometry board's equal-parts shape. "Two angles add up to s; the supplement of the other" and
"two alternate angles add up to s; each obtuse angle" follow the geometry board's round-3
shapes. Clock and compass questions keep the ordinary lesson (owner decision).
"""
import re
from fractions import Fraction as F

from examlib import ASK, B, FIG, MARK, NOTE, W, Retry, n, need, person, retry_unless
from examlib import item as _item

NODE = "gr5_angles"

_NUM = re.compile(r"\d+(?:[.,/]\d+)*")


def _nums(s):
    return {x.replace(",", "") for x in _NUM.findall(s)}


def item(*, q, ans, wrong, **kw):
    """examlib.item, keeping only slips whose note never names a number of the answer
    (a note that happens to say '30°' when the answer is 30 would read as a give-away)."""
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


def deg(x):
    """'40°'. A value that is not a short decimal means these numbers do not suit: draw again."""
    x = F(x)
    if (x * 10).denominator != 1 or x <= 0:
        raise Retry()
    return "%s°" % n(x)


def whole(x):
    return F(x).denominator == 1


def pos_whole(x):
    return whole(x) and x > 0


# ── Linear terms a·x + b, written the school way ─────────────────────────────

def term(a, b):
    """'x', '3x', 'x + 20', '2x − 10', '40'."""
    if a == 0:
        return n(b)
    s = "x" if a == 1 else "%dx" % a
    if b > 0:
        s += " + %s" % n(b)
    elif b < 0:
        s += " − %s" % n(-b)
    return s


def shown(a, b):
    """How the question prints an angle: 'x°', '3x°', '(2x + 10)°', '40°'."""
    if a == 0:
        return deg(b)
    if b == 0:
        return term(a, b) + "°"
    return "(%s)°" % term(a, b)


def shown_q(a, b):
    """How the question text prints an angle, so it can be read aloud: '3x degrees', '(2x + 10) degrees', '40°'."""
    if a == 0:
        return deg(b)
    if b == 0:
        return term(a, b) + " degrees"
    return "(%s) degrees" % term(a, b)


def said(a, b):
    """How the teacher says a term: '3 x plus 10'."""
    if a == 0:
        return n(b)
    s = "x" if a == 1 else "%d x" % a
    if b > 0:
        s += " plus %s" % n(b)
    elif b < 0:
        s += " minus %s" % n(-b)
    return s


def tidy(A, C, rhs):
    """'3x + 30 = 180' for a step or hint; '3x − 15 makes 45' when the plain number is taken away
    (the repo's sum checker reads '3x − 15 = 45' as 3 × −15)."""
    if C < 0 and A > 1:
        return "%s makes %s" % (term(A, C), n(rhs))
    return "%s = %s" % (term(A, C), n(rhs))


def chain(terms):
    """'2x + 10 + 3x − 20 + x + 40' (no brackets needed: every term is added)."""
    out = ""
    for i, (a, b) in enumerate(terms):
        t = term(a, b)
        out = t if i == 0 else out + " + " + t
    return out


def collect(terms):
    A = sum(a for a, _ in terms)
    C = sum(b for _, b in terms)
    return A, C


def listing(items):
    return ", ".join(items[:-1]) + " and " + items[-1]


def sum_lesson(beats_intro, terms, total, x, k, check_beats, close):
    """The equation lines for 'these angles add up to total', solved for x. Returns beats."""
    A, C = collect(terms)
    beats = list(beats_intro)
    beats.append(B("So we can write one equation: all of them together make %d." % total,
                   W("e1", "%s = %d" % (chain(terms), total))))
    if len(terms) > 1:
        beats.append(B("Put the x's together and the plain numbers together. That gives %s." % said(A, C),
                       W("e2", "%s = %d" % (term(A, C), total))))
    rest = total - C
    if C > 0:
        beats.append(B("How do we get %s on its own?" % said(A, 0),
                       ask=ASK(["take %s from both sides" % n(C), "add %s to both sides" % n(C), "divide by %s" % n(C)], 0,
                               "%s is added to %s, so take %s away from both sides." % (n(C), said(A, 0), n(C)), rot=k)))
        beats.append(B("%d minus %s is %s, so %s is %s." % (total, n(C), n(rest), said(A, 0), n(rest)),
                       W("e3", "%d − %s = %s" % (total, n(C), n(rest))), W("e4", "%s = %s" % (term(A, 0), n(rest)))))
    elif C < 0:
        beats.append(B("How do we get %s on its own?" % said(A, 0),
                       ask=ASK(["add %s to both sides" % n(-C), "take %s from both sides" % n(-C), "divide by %s" % n(-C)], 0,
                               "%s is taken away from %s, so add %s to both sides." % (n(-C), said(A, 0), n(-C)), rot=k)))
        beats.append(B("%d plus %s is %s, so %s is %s." % (total, n(-C), n(rest), said(A, 0), n(rest)),
                       W("e3", "%d + %s = %s" % (total, n(-C), n(rest))), W("e4", "%s = %s" % (term(A, 0), n(rest)))))
    else:
        beats.append(B("What do we do next?",
                       ask=ASK(["divide both sides by %d" % A, "take %d from both sides" % A, "multiply by %d" % A], 0,
                               "%s means %d times x, so divide by %d." % (said(A, 0), A, A), rot=k)))
    if A > 1:
        beats.append(B("%s divided by %d is %s." % (n(rest), A, n(x)), W("e5", "%s ÷ %d = %s" % (n(rest), A, n(x)))))
    beats.append(B("So x is %s." % n(x), W("ans", "x = %s" % n(x), "answer", True), MARK("ans", "x = %s" % n(x))))
    beats += check_beats
    beats.append(B(close))
    return beats


def flow_item(*, q, x, ans_note, wrong, hints, steps, beats, key):
    it = item(q=q, ans=n(x), ans_note=ans_note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=key)
    it["lesson"]["check"] = {"variable": "x", "value": n(x)}
    return it


def slip_x(value, note, calc):
    """A wrong value of x, only when the slip gives a clean positive number."""
    v = F(value)
    retry_unless(v > 0 and (v * 10).denominator == 1)
    return (n(v), note, calc)


# ── 1. Angles on a straight line, with a letter ──────────────────────────────

def t_line(rng, k, hard):
    if not hard:
        tpl = "ab"[k % 2]
        c = rng.choice(range(20, 71, 5))
        if tpl == "a":
            m = rng.choice([2, 3, 4])
            terms = [(1, 0), (m, 0), (0, c)]
        else:
            d = rng.choice(range(10, 41, 5))
            terms = [(1, 0), (1, d), (0, c)]
    else:
        tpl = "h"
        a, b = rng.choice([(2, 3), (3, 2), (2, 4), (4, 2), (3, 4)])
        p = rng.choice(range(5, 31, 5))
        qq = rng.choice(range(5, 31, 5))
        r = rng.choice(range(10, 51, 10))
        terms = [(a, p), (b, -qq), (1, r)]
    A, C = collect(terms)
    x = F(180 - C, A)
    retry_unless(pos_whole(x))
    vals = [a * x + b for a, b in terms]
    retry_unless(all(v > 0 for v in vals))
    need(sum(vals) == 180 and A * x + C == 180, "line angles two ways")
    names = [shown(a, b) for a, b in terms]
    qnames = [shown_q(a, b) for a, b in terms]
    what = rng.choice(["Three angles lie side by side along a straight line.",
                       "Three angles together make a straight angle.",
                       "Three angles sit next to each other on a straight line, sharing one corner point."])
    q = "%s They are %s. What is the value of x?" % (what, listing(qnames))
    if not hard and tpl == "a":
        m = terms[1][0]
        wrong = [
            slip_x(F(180 - c, m), "This shares %d among %d parts only. The angle x is one more part: there are %d x's in all." % (180 - c, m, m + 1),
                   "(180 − %d) ÷ %d" % (c, m)),
            slip_x(F(360 - c, m + 1), "This uses 360. Angles on a straight line make 180, not a full turn.", "(360 − %d) ÷ %d" % (c, m + 1)),
            slip_x(F(180, m + 1), "This forgets the %d° angle. It also sits on the line." % c, "180 ÷ %d" % (m + 1)),
            slip_x(F(180 + c, m + 1), "This adds %d instead of taking it away." % c, "(180 + %d) ÷ %d" % (c, m + 1)),
        ]
    elif not hard:
        d = terms[1][1]
        wrong = [
            slip_x(180 - c - d, "This counts only one x. There are two: x and x + %d." % d, "180 − %d − %d" % (c, d)),
            slip_x(F(180 - c, 2), "This forgets the extra %d in x + %d." % (d, d), "(180 − %d) ÷ 2" % c),
            slip_x(F(360 - c - d, 2), "This uses 360. Angles on a straight line make 180.", "(360 − %d − %d) ÷ 2" % (c, d)),
            slip_x(F(180 - c + d, 2), "This adds the %d instead of taking it away." % d, "(180 − %d + %d) ÷ 2" % (c, d)),
        ]
    else:
        (a, p), (b, mq), (_, r) = terms
        qq = -mq
        wrong = [
            slip_x(F(180 - (p + qq + r), A), "This adds the %d. In %s the %d is taken away." % (qq, term(b, -qq), qq),
                   "(180 − (%d + %d + %d)) ÷ %d" % (p, qq, r, A)),
            slip_x(F(180 - C, A - 1), "This misses the lone x in %s. There are %d x's in all." % (term(1, r), A),
                   "(180 − %d) ÷ %d" % (C, A - 1)),
            slip_x(F(360 - C, A), "This uses 360. Angles on a straight line make 180.", "(360 − %d) ÷ %d" % (C, A)),
            slip_x(F(180, A), "This leaves out the plain numbers %d, %d and %d." % (p, qq, r), "180 ÷ %d" % A),
        ]
    hints = [
        "Angles side by side on a straight line add up to 180°.",
        "Add the angles as they are written, then put the x's together and the plain numbers together.",
        "A similar one: angles of x, 2x and 30 degrees on a line give 3x + 30 = 180, so 3x = 150 and x = 50.",
    ]
    steps = ["Angles on a straight line: %s = 180." % chain(terms),
             "Put like parts together: %s." % tidy(A, C, 180)]
    if C > 0:
        steps.append("%dx = 180 − %d = %s." % (A, C, n(180 - C)) if A > 1 else "x = 180 − %d = %s." % (C, n(180 - C)))
    elif C < 0:
        steps.append("%dx = 180 + %d = %s." % (A, -C, n(180 - C)))
    if A > 1:
        steps.append("x = %s ÷ %d = %s." % (n(180 - C), A, n(x)))
    else:
        steps.append("So x = %s." % n(x))
    if len(steps) < 5 and A > 1:
        steps.append("So x = %s." % n(x))
    if len(steps) > 5:
        steps = steps[:4] + ["So x = %s." % n(x)]
    intro = [
        B("Three angles sit side by side on a straight line: %s. We want x." % listing([said(a, b) + ("" if a else " degrees") for a, b in terms]),
          W("q", "%s on a straight line" % ", ".join(names), "given", True), W("q2", "x = ?", label=True),
          FIG("f1", {"kind": "angles", "layout": "onLine", "parts": [{"label": term(a, b) if a else deg(b)} for a, b in terms]})),
        B("What do angles side by side on a straight line add up to?",
          ask=ASK(["180°", "90°", "360°"], 0, "A straight line is a half turn, which is 180 degrees.", rot=k)),
    ]
    checks = [B("Check: put %s back in. The angles are %s, and they add up to 180." % (n(x), listing([n(v) for v in vals])),
                W("c1", "%s = 180" % " + ".join(n(v) for v in vals)))]
    beats = sum_lesson(intro, terms, 180, x, k, checks,
                       "So with angles on a line, write them all equal to 180, then tidy up and share out.")
    note = "Yes! The angles add to 180, so %s = 180 and x = %s." % (term(A, C), n(x))
    return tpl, flow_item(q=q, x=x, ans_note=note, wrong=wrong, hints=hints, steps=steps, beats=beats,
                          key=("line", hard, tuple(terms)))


# ── 2. Angles at a point, with a letter ──────────────────────────────────────

def t_point(rng, k, hard):
    if not hard:
        tpl = "ab"[k % 2]
        if tpl == "a":
            m1, m2 = rng.choice([(2, 3), (2, 4), (3, 4), (2, 5), (3, 5)])
            c = rng.choice(range(60, 151, 10))
            terms = [(1, 0), (m1, 0), (m2, 0), (0, c)]
            right = False
        else:
            d = rng.choice(range(10, 41, 10))
            c1 = rng.choice(range(80, 141, 10))
            c2 = rng.choice(range(50, 111, 10))
            terms = [(1, 0), (1, d), (0, c1), (0, c2)]
            right = False
    else:
        tpl = "h"
        p = rng.choice(range(10, 41, 10))
        qq = rng.choice(range(10, 31, 10))
        r = rng.choice(range(10, 41, 10))
        c1, c2, c3 = rng.choice([(1, 2, 3), (2, 1, 3), (1, 3, 2), (3, 2, 1), (2, 3, 1)])
        terms = [(c1, p), (c2, -qq), (c3, r), (0, 90)]
        right = True
    A, C = collect(terms)
    x = F(360 - C, A)
    retry_unless(pos_whole(x))
    vals = [a * x + b for a, b in terms]
    retry_unless(all(v > 0 for v in vals) and all(v != 180 for v in vals))
    need(sum(vals) == 360 and A * x + C == 360, "point angles two ways")
    names = [shown(a, b) for a, b in terms]
    qnames = [shown_q(a, b) for a, b in terms]
    if right:
        q = "Four angles meet at a point. Three of them are %s. The fourth is a right angle. What is the value of x?" % listing(qnames[:3])
    else:
        q = "Four angles meet at a point, filling the whole turn. They are %s. What is the value of x?" % listing(qnames)
    if tpl == "a":
        _, (m1, _), (m2, _), (_, c) = terms
        wrong = [
            slip_x(F(180 - c, A), "This uses 180. Angles all the way round a point make 360.", "(180 − %d) ÷ %d" % (c, A)),
            slip_x(F(360 - c, m1 + m2), "This misses the lone x. There are %d x's in all." % A, "(360 − %d) ÷ %d" % (c, m1 + m2)),
            slip_x(F(360, A), "This forgets the %d° angle." % c, "360 ÷ %d" % A),
            slip_x(F(360 + c, A), "This adds %d instead of taking it away." % c, "(360 + %d) ÷ %d" % (c, A)),
        ]
    elif tpl == "b":
        _, (_, d), (_, c1), (_, c2) = terms
        wrong = [
            slip_x(F(180 - C, 2), "This uses 180. Angles all the way round a point make 360.", "(180 − %d) ÷ 2" % C),
            slip_x(360 - C, "This counts only one x. There are two: x and x + %d." % d, "360 − %d − %d − %d" % (d, c1, c2)),
            slip_x(F(360 - c1 - c2, 2), "This forgets the extra %d in x + %d." % (d, d), "(360 − %d − %d) ÷ 2" % (c1, c2)),
            slip_x(F(360 - c1 - c2 + d, 2), "This adds the %d instead of taking it away." % d, "(360 − %d − %d + %d) ÷ 2" % (c1, c2, d)),
        ]
    else:
        (_, p), (_, mq), (_, r), _ = terms
        qq = -mq
        wrong = [
            slip_x(F(360 - (p - qq + r), A), "This forgets the right angle. It is 90°, and it is part of the full turn.",
                   "(360 − (%d − %d + %d)) ÷ %d" % (p, qq, r, A)),
            slip_x(F(180 - C, A), "This uses 180. Angles all the way round a point make 360.", "(180 − %d) ÷ %d" % (C, A)),
            slip_x(F(360 - (p + qq + r + 90), A), "This adds the %d. In %s the %d is taken away." % (qq, term(c2, -qq), qq),
                   "(360 − (%d + %d + %d + 90)) ÷ %d" % (p, qq, r, A)),
            slip_x(F(360 - C, 5), "This counts 5 x's. There are %d + %d + %d = 6." % (c1, c2, c3), "(360 − %d) ÷ 5" % C),
        ]
    hints = [
        "Angles all the way round a point add up to 360°." + (" A right angle is 90°." if right else ""),
        "Add all the angles, put the x's together and the plain numbers together, and make it equal 360.",
        "A similar one: angles of x, 2x, 3x and 60 degrees round a point give 6x + 60 = 360, so 6x = 300 and x = 50.",
    ]
    if right:
        steps = ["A right angle is 90°, so %s = 360." % chain(terms)]
    else:
        steps = ["Round a point: %s = 360." % chain(terms)]
    steps += ["Put like parts together: %s." % tidy(A, C, 360),
              "%dx = 360 − %d = %s." % (A, C, n(360 - C)) if A > 1 else "x = 360 − %d = %s." % (C, n(360 - C))]
    if A > 1:
        steps.append("x = %s ÷ %d = %s." % (n(360 - C), A, n(x)))
    labels = [term(a, b) if a else deg(b) for a, b in terms]
    intro = [
        B("Four angles meet at a point: %s. We want x." % listing([said(a, b) + ("" if a else " degrees") for a, b in terms]),
          W("q", "%s at a point" % ", ".join(names), "given", True), W("q2", "x = ?", label=True),
          FIG("f1", {"kind": "angles", "layout": "aroundPoint", "parts": [{"label": t} for t in labels]})),
        B("What do angles all the way round a point add up to?",
          ask=ASK(["360°", "180°", "90°"], 0, "All the way round is a full turn, 360 degrees.", rot=k)),
    ]
    if right:
        intro.insert(1, B("The fourth angle is a right angle, so it is 90 degrees.", W("l1", "right angle = 90°", label=True)))
    checks = [B("Check: put %s back in. The angles are %s, and they add up to 360." % (n(x), listing([n(v) for v in vals])),
                W("c1", "%s = 360" % " + ".join(n(v) for v in vals)))]
    beats = sum_lesson(intro, terms, 360, x, k, checks,
                       "So round a point, every angle counts towards 360, even one written in words.")
    note = "Yes! The angles add to 360, so %s = 360 and x = %s." % (term(A, C), n(x))
    return tpl, flow_item(q=q, x=x, ans_note=note, wrong=wrong, hints=hints, steps=steps, beats=beats,
                          key=("point", hard, tuple(terms)))


# ── 3. Two lines crossing: opposite angles, next-door angles ─────────────────

def eq_lesson(intro, left, right, x, k, checks, close):
    """Beats for left = right (both linear, left has more x's), solved for x."""
    (a, p), (b, qq) = left, right
    beats = list(intro)
    beats.append(B("So we can write one equation: %s equals %s." % (said(a, p), said(b, qq)),
                   W("e1", "%s = %s" % (term(a, p), term(b, qq)))))
    beats.append(B("Take %s from both sides. That leaves %s equals %s." % (said(b, 0), said(a - b, p), n(qq)),
                   W("e2", "%s = %s" % (term(a - b, p), n(qq)))))
    rest = qq - p
    if p > 0:
        beats.append(B("How do we get %s on its own?" % said(a - b, 0),
                       ask=ASK(["take %s from both sides" % n(p), "add %s to both sides" % n(p), "divide by %s" % n(p)], 0,
                               "%s is added, so take it away from both sides." % n(p), rot=k)))
        beats.append(B("%s minus %s is %s." % (n(qq), n(p), n(rest)),
                       W("e3", "%s − %s = %s" % (n(qq), n(p), n(rest))), W("e4", "%s = %s" % (term(a - b, 0), n(rest)))))
    else:
        beats.append(B("How do we get %s on its own?" % said(a - b, 0),
                       ask=ASK(["add %s to both sides" % n(-p), "take %s from both sides" % n(-p), "divide by %s" % n(-p)], 0,
                               "%s is taken away, so add it to both sides." % n(-p), rot=k)))
        beats.append(B("%s plus %s is %s." % (n(qq), n(-p), n(rest)),
                       W("e3", "%s + %s = %s" % (n(qq), n(-p), n(rest))), W("e4", "%s = %s" % (term(a - b, 0), n(rest)))))
    if a - b > 1:
        beats.append(B("%s divided by %d is %s." % (n(rest), a - b, n(x)), W("e5", "%s ÷ %d = %s" % (n(rest), a - b, n(x)))))
    beats.append(B("So x is %s." % n(x), W("ans", "x = %s" % n(x), "answer", True), MARK("ans", "x = %s" % n(x))))
    beats += checks
    beats.append(B(close))
    return beats


def t_cross(rng, k, hard):
    if not hard:
        tpl = "ab"[k % 2]
        a = rng.choice([2, 3, 4, 5])
        b = rng.choice([1, 2, 3])
        p = rng.choice(range(-40, 41, 5)) if tpl == "a" else rng.choice(range(5, 46, 5))
        qq = rng.choice(range(20, 91, 5))
        retry_unless(p != 0 and a > b)
        x = F(qq - p, a - b)
        retry_unless(pos_whole(x))
        v1, v2 = a * x + p, b * x + qq
        retry_unless(v1 == v2 and 0 < v1 < 180 and v1 != 90)
        need(a * x + p == b * x + qq, "opposite angles equal")
        q = ("Two straight lines cross each other. Two vertically opposite angles are %s and %s. What is the value of x?"
             % (shown_q(a, p), shown_q(b, qq)))
        wrong = [
            slip_x(F(180 - p - qq, a + b), "This adds the two angles to make 180. Vertically opposite angles are equal; it is next-door angles that make 180.",
                   "(180 + %d − %d) ÷ %d" % (-p, qq, a + b) if p < 0 else "(180 − %d − %d) ÷ %d" % (p, qq, a + b)),
            slip_x(F(qq + p, a - b), ("This takes away %d instead of adding it to both sides." % -p) if p < 0 else
                   ("This adds %d instead of taking it from both sides." % p),
                   "(%d − %d) ÷ %d" % (qq, -p, a - b) if p < 0 else "(%d + %d) ÷ %d" % (qq, p, a - b)),
            slip_x(F(qq - p, a), "This divides by %d. Taking %s from both sides leaves %s." % (a, term(b, 0), "just x" if a - b == 1 else term(a - b, 0)),
                   "(%d + %d) ÷ %d" % (qq, -p, a) if p < 0 else "(%d − %d) ÷ %d" % (qq, p, a)),
            slip_x(F(360 - p - qq, a + b), "This adds the two angles to make 360. Vertically opposite angles are equal.",
                   "(360 + %d − %d) ÷ %d" % (-p, qq, a + b) if p < 0 else "(360 − %d − %d) ÷ %d" % (p, qq, a + b)),
        ]
        hints = [
            "When two straight lines cross, the angles straight across from each other are equal.",
            "Write %s = %s, then take %s from both sides." % (term(a, p), term(b, qq), "x" if b == 1 else "%dx" % b),
            "A similar one: 3x + 10 = x + 50 gives 2x + 10 = 50, so 2x = 40 and x = 20.",
        ]
        rest = qq - p
        steps = ["Vertically opposite angles are equal: %s = %s." % (term(a, p), term(b, qq)),
                 "Take %s from both sides: %s." % ("x" if b == 1 else "%dx" % b, tidy(a - b, p, qq)),
                 ("%dx = %s − %s = %s." % (a - b, n(qq), n(p), n(rest)) if p > 0 else
                  "%dx = %s + %s = %s." % (a - b, n(qq), n(-p), n(rest))) if a - b > 1 else
                 ("x = %s − %s = %s." % (n(qq), n(p), n(rest)) if p > 0 else "x = %s + %s = %s." % (n(qq), n(-p), n(rest)))]
        if a - b > 1:
            steps.append("x = %s ÷ %d = %s." % (n(rest), a - b, n(x)))
        else:
            steps.append("So x = %s." % n(x))
        intro = [
            B("Two straight lines cross. Two angles straight across from each other are %s and %s degrees. We want x." % (said(a, p), said(b, qq)),
              W("q", "Opposite angles: %s and %s" % (shown(a, p), shown(b, qq)), "given", True), W("q2", "x = ?", label=True),
              FIG("f1", {"kind": "angles", "layout": "crossing", "parts": [{"label": term(a, p)}, {"label": "next door"},
                                                                          {"label": term(b, qq)}, {"label": "next door"}]})),
            B("What do we know about two angles straight across from each other?",
              ask=ASK(["they are equal", "they add up to 180°", "they add up to 90°"], 0,
                      "Each one makes 180 with the same next-door angle, so they must be equal.", rot=k)),
        ]
        checks = [B("Check: put %s back in. Both angles come to %s degrees, so they are equal." % (n(x), n(v1)),
                    W("c1", "%d × %s + %s = %s" % (a, n(x), n(p), n(v1)) if p > 0 else "%d × %s − %s = %s" % (a, n(x), n(-p), n(v1))),
                    W("c2", ("%d × %s + %s = %s" % (b, n(x), n(qq), n(v2))) if b > 1 else "%s + %s = %s" % (n(x), n(qq), n(v2))))]
        beats = eq_lesson(intro, (a, p), (b, qq), x, k, checks,
                          "So at a crossing, opposite angles are equal: set them equal and solve.")
        note = "Yes! Opposite angles are equal, so %s = %s and x = %s." % (term(a, p), term(b, qq), n(x))
        return tpl, flow_item(q=q, x=x, ans_note=note, wrong=wrong, hints=hints, steps=steps, beats=beats,
                              key=("cross", a, b, p, qq))
    # Hard: next-door angles at a crossing make 180 (the trap is setting them equal).
    tpl = "h"
    a = rng.choice([2, 3, 4])
    b = rng.choice([1, 2, 3])
    p = rng.choice(range(5, 41, 5))
    qq = rng.choice(range(5, 41, 5))
    retry_unless(a != b)
    terms = [(a, p), (b, qq)]
    A, C = collect(terms)
    x = F(180 - C, A)
    retry_unless(pos_whole(x))
    v1, v2 = a * x + p, b * x + qq
    retry_unless(v1 != v2 and v1 + v2 == 180)
    need((a + b) * x + p + qq == 180, "next-door angles two ways")
    q = ("Two straight lines cross each other. One of the angles is %s and the angle next to it, on the same straight line, is %s. What is the value of x?"
         % (shown_q(a, p), shown_q(b, qq)))
    eqx = F(qq - p, a - b)
    wrong = [
        slip_x(eqx, "This sets the two angles equal. That is true for opposite angles; next-door angles add up to 180.",
               "(%d − %d) ÷ (%d − %d)" % (qq, p, a, b)),
        slip_x(F(360 - C, A), "This uses 360. Two next-door angles on a straight line make 180.", "(360 − %d) ÷ %d" % (C, A)),
        slip_x(F(180 - C, A - 1) if A > 1 else 0, "This counts one x too few. There are %d x's in all." % A, "(180 − %d) ÷ %d" % (C, A - 1)),
        slip_x(F(90 - C, A) if 90 > C else 0, "This uses 90. The two angles sit along a straight line, which makes 180.", "(90 − %d) ÷ %d" % (C, A)),
    ]
    hints = [
        "Next-door angles along a straight line add up to 180°. They are not equal.",
        "Write %s + %s = 180, then put the x's together and the plain numbers together." % (term(a, p), term(b, qq)),
        "A similar one: 2x + 10 and x + 20 next to each other give 3x + 30 = 180, so x = 50.",
    ]
    steps = ["Next-door angles on a line: %s + %s = 180." % (term(a, p), term(b, qq)),
             "So %s = 180." % term(A, C),
             "%dx = 180 − %d = %s." % (A, C, n(180 - C)),
             "x = %s ÷ %d = %s." % (n(180 - C), A, n(x))]
    intro = [
        B("Two straight lines cross. One angle is %s degrees and the one next to it is %s degrees. We want x." % (said(a, p), said(b, qq)),
          W("q", "Next-door angles: %s and %s" % (shown(a, p), shown(b, qq)), "given", True), W("q2", "x = ?", label=True),
          FIG("f1", {"kind": "angles", "layout": "onLine", "parts": [{"label": term(a, p)}, {"label": term(b, qq)}]})),
        B("These two angles sit side by side along one straight line. What do they add up to?",
          ask=ASK(["180°", "they are equal", "360°"], 0, "Side by side along a straight line makes a half turn, 180 degrees.", rot=k)),
    ]
    checks = [B("Check: put %s back in. The angles are %s and %s, and %s plus %s is 180." % (n(x), n(v1), n(v2), n(v1), n(v2)),
                W("c1", "%s + %s = 180" % (n(v1), n(v2))))]
    beats = sum_lesson(intro, terms, 180, x, k, checks,
                       "So at a crossing: opposite angles are equal, next-door angles make 180. Read which pair you have.")
    note = "Yes! Next-door angles make 180, so %s = 180 and x = %s." % (term(A, C), n(x))
    return tpl, flow_item(q=q, x=x, ans_note=note, wrong=wrong, hints=hints, steps=steps, beats=beats,
                          key=("crossH", a, b, p, qq))


# ── 4. Complements and supplements ───────────────────────────────────────────

def t_compsupp(rng, k, hard):
    if not hard:
        tpl = "abc"[k % 3]
        if tpl == "a":
            c = rng.choice([x for x in range(12, 80) if x % 10 != 0])
            comp = 90 - c
            ans = 180 - comp
            need(ans == 90 + c, "supplement of the complement two ways")
            q = "What is the supplement of the complement of %d°?" % c
            wrong = [
                (deg(comp), "This stops at the complement. The question then asks for its supplement.", "90 − %d" % c),
                (deg(180 - c), "This is the supplement of %d° itself. First find the complement, then its supplement." % c, "180 − %d" % c),
                (deg(360 - comp), "This takes the complement from 360. A supplement makes 180.", "360 − (90 − %d)" % c),
                (deg(90 - comp), "This takes the complement twice. The second step is a supplement, which makes 180.", "90 − (90 − %d)" % c),
            ]
            hints = [
                "Work from the inside: first the complement of %d°, then the supplement of that." % c,
                "Complements add up to 90°; supplements add up to 180°.",
                "A similar one: the complement of 35° is 55°, and the supplement of 55° is 125°.",
            ]
            steps = ["The complement of %d° is 90 − %d = %d°." % (c, c, comp),
                     "The supplement of %d° is 180 − %d = %d°." % (comp, comp, ans),
                     "So the answer is %d°." % ans]
            beats = [
                B("We want the supplement of the complement of %d degrees. Two jobs, from the inside out." % c,
                  W("q", "Supplement of the complement of %d°" % c, "given", True), W("q2", "Answer = ?", label=True),
                  FIG("f1", {"kind": "angles", "layout": "inRightAngle", "parts": [{"label": deg(c), "size": c}, {"label": "?"}]})),
                B("First job: the complement. What do an angle and its complement add up to?",
                  ask=ASK(["90°", "180°", "360°"], 0, "Complementary angles fill a right angle, 90 degrees.", rot=k)),
                B("So the complement is 90 minus %d, which is %d degrees." % (c, comp),
                  W("s1", "90 − %d = %d" % (c, comp)), NOTE("s1", "= %d" % comp, "complement")),
                B("Second job: the supplement of %d. What must it add up to with %d?" % (comp, comp),
                  ask=ASK(["180°", "90°", "360°"], 0, "Supplementary angles make a straight line, 180 degrees.", rot=k + 1)),
                B("180 minus %d is %d." % (comp, ans), W("s2", "180 − %d = %d" % (comp, ans)),
                  W("ans", "Answer = %s" % deg(ans), "answer", True), MARK("ans", deg(ans))),
                B("Check: %d plus %d is 90, and %d plus %d is 180." % (c, comp, comp, ans),
                  W("c1", "%d + %d = 90" % (c, comp)), W("c2", "%d + %d = 180" % (comp, ans))),
                B("So for a chain of complements and supplements, do the inside job first, then the outside one."),
            ]
            note = "Yes! The complement is 90 − %d = %d°, and its supplement is 180 − %d = %d°." % (c, comp, comp, ans)
            key = ("cs-a", c)
        elif tpl == "b":
            c = rng.choice([x for x in range(95, 170) if x % 10 != 0])
            sup = 180 - c
            ans = 90 - sup
            need(ans == c - 90 and ans > 0, "complement of the supplement two ways")
            q = "What is the complement of the supplement of %d°?" % c
            wrong = [
                (deg(sup), "This stops at the supplement. The question then asks for its complement.", "180 − %d" % c),
                (deg(270 - c), "This takes the supplement from 360. A supplement makes 180.", "360 − %d − 90" % c),
                (deg(180 - sup), "This takes the supplement twice. The second step is a complement, which makes 90.", "180 − (180 − %d)" % c),
                (deg(90 + sup), "This adds 90 instead of taking the supplement from 90.", "90 + (180 − %d)" % c),
            ]
            hints = [
                "Work from the inside: first the supplement of %d°, then the complement of that." % c,
                "Supplements add up to 180°; complements add up to 90°.",
                "A similar one: the supplement of 130° is 50°, and the complement of 50° is 40°.",
            ]
            steps = ["The supplement of %d° is 180 − %d = %d°." % (c, c, sup),
                     "The complement of %d° is 90 − %d = %d°." % (sup, sup, ans),
                     "So the answer is %d°." % ans]
            beats = [
                B("We want the complement of the supplement of %d degrees. Two jobs, from the inside out." % c,
                  W("q", "Complement of the supplement of %d°" % c, "given", True), W("q2", "Answer = ?", label=True),
                  FIG("f1", {"kind": "angles", "layout": "onLine", "parts": [{"label": deg(c), "size": c}, {"label": "?"}]})),
                B("First job: the supplement. What do an angle and its supplement add up to?",
                  ask=ASK(["180°", "90°", "360°"], 0, "Supplementary angles make a straight line, 180 degrees.", rot=k)),
                B("So the supplement is 180 minus %d, which is %d degrees." % (c, sup),
                  W("s1", "180 − %d = %d" % (c, sup)), NOTE("s1", "= %d" % sup, "supplement")),
                B("Second job: the complement of %d. What must it add up to with %d?" % (sup, sup),
                  ask=ASK(["90°", "180°", "360°"], 0, "Complementary angles fill a right angle, 90 degrees.", rot=k + 1)),
                B("90 minus %d is %d." % (sup, ans), W("s2", "90 − %d = %d" % (sup, ans)),
                  W("ans", "Answer = %s" % deg(ans), "answer", True), MARK("ans", deg(ans))),
                B("Check: %d plus %d is 180, and %d plus %d is 90." % (c, sup, sup, ans),
                  W("c1", "%d + %d = 180" % (c, sup)), W("c2", "%d + %d = 90" % (sup, ans))),
                B("So do the inside job first. A complement only exists for an angle smaller than 90."),
            ]
            note = "Yes! The supplement is 180 − %d = %d°, and its complement is 90 − %d = %d°." % (c, sup, sup, ans)
            key = ("cs-b", c)
        else:
            s = rng.choice(range(100, 171, 10))
            a = rng.choice([x for x in range(55, 100) if x % 5 == 0])
            other = s - a
            retry_unless(0 < other < a and other != 90)
            ans = 180 - other
            need(ans + other == 180 and other + a == s, "supplement of the other two ways")
            q = "Two angles add up to %d°. One of them is %d°. What is the supplement of the smaller angle?" % (s, a)
            wrong = [
                (deg(other), "This is the smaller angle itself. The question asks for its supplement.", "%d − %d" % (s, a)),
                (deg(180 - a), "This is the supplement of %d°, the larger angle." % a, "180 − %d" % a),
                (deg(90 - other) if other < 90 else deg(360 - other),
                 "This is the complement of the smaller angle. A supplement makes 180." if other < 90 else
                 "This takes the smaller angle from 360. A supplement makes 180.",
                 "90 − (%d − %d)" % (s, a) if other < 90 else "360 − (%d − %d)" % (s, a)),
                (deg(180 - s), "This takes the total from 180. First find the smaller angle.", "180 − %d" % s),
            ]
            hints = [
                "Two jobs: find the other angle first, then its supplement.",
                "The other angle is %d − %d. A supplement adds up to 180° with its angle." % (s, a),
                "A similar one: two angles make 150° and one is 90°. The other is 60°, and its supplement is 120°.",
            ]
            steps = ["The other angle = %d − %d = %d°, the smaller one." % (s, a, other),
                     "Its supplement = 180 − %d = %d°." % (other, ans),
                     "So the supplement of the smaller angle is %d°." % ans]
            beats = [
                B("Two angles add up to %d degrees, and one of them is %d degrees. We want the supplementary angle of the smaller one." % (s, a),
                  W("q", "Two angles: sum %d°, one is %d°" % (s, a), "given", True),
                  W("q2", "Supplementary angle of the smaller one = ?", label=True)),
                B("First job: find the other angle. Which sum does that?",
                  ask=ASK(["%d − %d" % (s, a), "%d + %d" % (s, a), "180 − %d" % a], 0,
                          "The two angles make %d, so take away the one we know." % s, rot=k)),
                B("%d minus %d is %d. The other angle is %d degrees." % (s, a, other, other), W("s1", "%d − %d = %d" % (s, a, other))),
                B("So the two angles are %d degrees and %d degrees. The smaller one is %d." % (a, other, other),
                  W("l2", "Angles: %d° and %d°" % (a, other), label=True), MARK("l2", "%d°" % other)),
                B("Second job: the supplementary angle of %d. What must %d and its partner add up to?" % (other, other),
                  ask=ASK(["180", "90", str(s)], 0, "Supplementary angles make a straight line, 180 degrees.", rot=k + 1)),
                B("So the partner is 180 minus %d, which is %d." % (other, ans),
                  W("ans", "180 − %d = %d" % (other, ans), "answer"), MARK("ans", str(ans))),
                B("Check: %d plus %d is 180. Yes, a straight line." % (other, ans), W("c1", "%d + %d = 180" % (other, ans))),
                B("For a two-job question, underline what is really being asked, and do the jobs one at a time."),
            ]
            note = "Yes! The smaller angle is %d − %d = %d°, and 180 − %d = %d°." % (s, a, other, other, ans)
            key = ("cs-c", s, a)
        return tpl, item(q=q, ans=deg(ans), ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=key)
    # Hard: the supplement is k times the complement (supplement − complement is always 90).
    tpl = "ab"[k % 2]
    if tpl == "a":
        m = rng.choice([3, 4, 7, 10, 11])
        comp = F(90, m - 1)
        retry_unless(pos_whole(comp))
        ang = 90 - comp
        sup = 180 - ang
        need(sup == m * comp and ang + comp == 90, "supplement k times complement two ways")
        q = "The supplement of an angle is %d times its complement. What is the angle?" % m
        wrong = [
            (deg(comp), "This is the complement. The question asks for the angle.", "90 ÷ (%d − 1)" % m),
            (deg(sup), "This is the supplement. The question asks for the angle.", "%d × 90 ÷ (%d − 1)" % (m, m)),
            (deg(90 - F(90, m)), "This shares 90 into %d parts. The supplement is %d parts and the complement 1, so the gap of 90 is %d − 1 parts." % (m, m, m),
             "90 − 90 ÷ %d" % m),
            (deg(180 - F(180, m)) if whole(F(180, m)) else deg(F(180, m)),
             "This shares 180 into %d parts. The gap between a supplement and a complement is 90." % m if whole(F(180, m)) else
             "This shares 180 into %d parts. The gap between a supplement and a complement is 90." % m,
             "180 − 180 ÷ %d" % m if whole(F(180, m)) else "180 ÷ %d" % m),
        ]
        hints = [
            "An angle's supplement is always 90° bigger than its complement.",
            "If the complement is 1 part, the supplement is %d parts, so %d − 1 parts make 90°." % (m, m),
            "A similar one: supplement 3 times the complement. 2 parts make 90°, so the complement is 45° and the angle 45°.",
        ]
        steps = ["Supplement − complement = 180 − 90 = 90°.",
                 "Complement = 1 part, supplement = %d parts, so %d parts = 90°." % (m, m - 1),
                 "Complement = 90 ÷ %d = %s°." % (m - 1, n(comp)),
                 "Angle = 90 − %s = %s°." % (n(comp), n(ang))]
        beats = [
            B("An angle's supplement is %d times its complement. We want the angle." % m,
              W("q", "Supplement = %d × complement" % m, "given", True), W("q2", "Angle = ?", label=True)),
            B("Here is the key idea. The supplement makes 180 with the angle, and the complement makes 90. So how much bigger is the supplement?",
              ask=ASK(["90° bigger", "2 times as big", "180° bigger"], 0, "180 take away 90 is 90, for every angle.", rot=k)),
            B("180 minus 90 is 90. The supplement is always 90 more than the complement.", W("s1", "180 − 90 = 90")),
            B("Call the complement 1 part. The supplement is %d parts, so the extra %d parts are the 90 degrees." % (m, m - 1),
              W("l1", "%d parts − 1 part = 90°" % m, label=True), W("s2", "%d − 1 = %d" % (m, m - 1))),
            B("One part is 90 divided by %d, which is %s. That is the complement." % (m - 1, n(comp)),
              W("s3", "90 ÷ %d = %s" % (m - 1, n(comp)))),
            B("The angle and its complement make 90: 90 minus %s is %s." % (n(comp), n(ang)),
              W("s4", "90 − %s = %s" % (n(comp), n(ang))), W("ans", "Angle = %s" % deg(ang), "answer", True), MARK("ans", deg(ang))),
            B("Check: the supplement is 180 minus %s, which is %s, and %d times %s is %s too." % (n(ang), n(sup), m, n(comp), n(sup)),
              W("c1", "180 − %s = %s" % (n(ang), n(sup))), W("c2", "%d × %s = %s" % (m, n(comp), n(sup)))),
            B("So remember the gap: a supplement is always exactly 90 degrees more than a complement."),
        ]
        note = "Yes! The gap of 90° is %d parts, so the complement is %s° and the angle 90 − %s = %s°." % (m - 1, n(comp), n(comp), n(ang))
        key = ("csH-a", m)
    else:
        d = rng.choice(range(10, 71, 10))
        ang = F(90 + d, 2)
        retry_unless(pos_whole(ang))
        comp = 90 - ang
        sup = 180 - ang
        need(ang - comp == d and sup == 90 + comp, "angle d more than its complement two ways")
        q = "An angle is %d° more than its complement. What is the supplement of the angle?" % d
        wrong = [
            (deg(ang), "This is the angle itself. The question asks for its supplement.", "(90 + %d) ÷ 2" % d),
            (deg(180 - F(90 - d, 2)), "This takes the %d away before halving. The angle is the bigger one, so add the %d." % (d, d), "180 − (90 − %d) ÷ 2" % d),
            (deg(180 - F(180 + d, 2)), "This uses 180 for the angle and its complement. Complements make 90.", "180 − (180 + %d) ÷ 2" % d),
            (deg(180 - d), "This is the supplement of %d°. The %d° is only the gap between the two angles." % (d, d), "180 − %d" % d),
        ]
        hints = [
            "The angle and its complement add up to 90°, and the angle is the bigger one by %d°." % d,
            "Take the gap off, share what is left equally, then add the gap back to get the angle.",
            "A similar one: an angle 20° more than its complement is (90 + 20) ÷ 2 = 55°, and its supplement is 125°.",
        ]
        steps = ["Angle + complement = 90, and angle − complement = %d." % d,
                 "Angle = (90 + %d) ÷ 2 = %s°." % (d, n(ang)),
                 "Supplement = 180 − %s = %s°." % (n(ang), n(sup)),
                 "So the supplement is %s°." % n(sup)]
        beats = [
            B("An angle is %d degrees more than its complement. We want the supplement of the angle." % d,
              W("q", "Angle = complement + %d°" % d, "given", True), W("q2", "Supplement of the angle = ?", label=True)),
            B("The angle and its complement fill a right angle. What do they add up to?",
              ask=ASK(["90°", "180°", "%d°" % d], 0, "Complementary angles fill a right angle, 90 degrees.", rot=k)),
            B("Take the extra %d off the 90. What is left is shared equally: 90 minus %d is %d." % (d, d, 90 - d),
              W("s1", "90 − %d = %d" % (d, 90 - d))),
            B("Half of that is the complement: %d divided by 2 is %s." % (90 - d, n(comp)), W("s2", "%d ÷ 2 = %s" % (90 - d, n(comp)))),
            B("The angle is %d more: %s plus %d is %s." % (d, n(comp), d, n(ang)), W("s3", "%s + %d = %s" % (n(comp), d, n(ang)))),
            B("Now the supplement of the angle: 180 minus %s is %s." % (n(ang), n(sup)),
              W("s4", "180 − %s = %s" % (n(ang), n(sup))), W("ans", "Supplement = %s" % deg(sup), "answer", True), MARK("ans", deg(sup))),
            B("Check: %s plus %s is 90, and %s plus %s is 180." % (n(ang), n(comp), n(ang), n(sup)),
              W("c1", "%s + %s = 90" % (n(ang), n(comp))), W("c2", "%s + %s = 180" % (n(ang), n(sup)))),
            B("Two jobs again: find the angle from the sum and the gap, then answer what is asked."),
        ]
        note = "Yes! The angle is (90 + %d) ÷ 2 = %s°, so its supplement is 180 − %s = %s°." % (d, n(ang), n(ang), n(sup))
        key = ("csH-b", d)
    return tpl, item(q=q, ans=deg(ang if tpl == "a" else sup), ans_note=note, wrong=wrong, hints=hints, steps=steps,
                     lesson_beats=beats, key=key)


# ── 5. Parallel lines crossed by a third line ────────────────────────────────

def t_parallel(rng, k, hard):
    if not hard:
        tpl = "ab"[k % 2]
        if tpl == "a":
            a = rng.choice([2, 3, 4, 5])
            b = rng.choice([1, 2, 3])
            retry_unless(a > b)
            p = rng.choice(range(-40, 0, 5))
            qq = rng.choice(range(20, 71, 5))
            x = F(qq - p, a - b)
            retry_unless(pos_whole(x))
            v = a * x + p
            retry_unless(v == b * x + qq and 20 < v < 160 and v != 90)
            q = ("Two parallel lines are crossed by a third straight line. Two alternate angles between the parallel lines are %s and %s. What is the value of x?"
                 % (shown_q(a, p), shown_q(b, qq)))
            wrong = [
                slip_x(F(180 - p - qq, a + b), "This adds the two angles to make 180. Alternate angles are equal.",
                       "(180 + %d − %d) ÷ %d" % (-p, qq, a + b)),
                slip_x(F(qq + p, a - b), "This takes away %d instead of adding it to both sides." % (-p),
                       "(%d − %d) ÷ %d" % (qq, -p, a - b)),
                slip_x(F(qq - p, a), "This divides by %d. Taking %s from both sides leaves %s." % (a, term(b, 0), "just x" if a - b == 1 else term(a - b, 0)),
                       "(%d + %d) ÷ %d" % (qq, -p, a)),
                slip_x(F(360 - p - qq, a + b), "This adds the two angles to make 360. Alternate angles are equal.",
                       "(360 + %d − %d) ÷ %d" % (-p, qq, a + b)),
            ]
            hints = [
                "Alternate angles sit on opposite sides of the crossing line, between the parallel lines. They are equal.",
                "Write %s = %s and solve for x." % (term(a, p), term(b, qq)),
                "A similar one: 3x − 10 = x + 30. Take x from both sides and add 10: 2x = 40, so x = 20.",
            ]
            rest = qq - p
            steps = ["Alternate angles are equal: %s = %s." % (term(a, p), term(b, qq)),
                     "Take %s from both sides: %s." % ("x" if b == 1 else "%dx" % b, tidy(a - b, p, qq)),
                     ("%dx = %d + %d = %d." % (a - b, qq, -p, rest)) if a - b > 1 else "x = %d + %d = %d." % (qq, -p, rest)]
            steps.append("x = %d ÷ %d = %s." % (rest, a - b, n(x)) if a - b > 1 else "So x = %s." % n(x))
            intro = [
                B("Two parallel lines are crossed by a third line. Two alternate angles are %s and %s degrees. We want x." % (said(a, p), said(b, qq)),
                  W("q", "Alternate angles: %s and %s" % (shown(a, p), shown(b, qq)), "given", True), W("q2", "x = ?", label=True)),
                B("What do we know about a pair of alternate angles between parallel lines?",
                  ask=ASK(["they are equal", "they add up to 180", "one is double the other"], 0,
                          "Alternate angles make a Z shape between the parallel lines, and they are equal.", rot=k)),
            ]
            checks = [B("Check: put %s back in. Both angles come to %s degrees." % (n(x), n(v)),
                        W("c1", "%d × %s − %d = %s" % (a, n(x), -p, n(v))),
                        W("c2", ("%d × %s + %d = %s" % (b, n(x), qq, n(v))) if b > 1 else "%s + %d = %s" % (n(x), qq, n(v))))]
            beats = eq_lesson(intro, (a, p), (b, qq), x, k, checks,
                              "So with parallel lines, spot the Z shape: alternate angles are equal.")
            note = "Yes! Alternate angles are equal, so %s = %s and x = %s." % (term(a, p), term(b, qq), n(x))
            return tpl, flow_item(q=q, x=x, ans_note=note, wrong=wrong, hints=hints, steps=steps, beats=beats,
                                  key=("parA", a, b, p, qq))
        a = rng.choice([2, 3, 4])
        b = rng.choice([1, 2, 3])
        p = rng.choice(range(5, 41, 5))
        qq = rng.choice(range(5, 41, 5))
        retry_unless(a != b)
        terms = [(a, p), (b, qq)]
        A, C = collect(terms)
        x = F(180 - C, A)
        retry_unless(pos_whole(x))
        v1, v2 = a * x + p, b * x + qq
        retry_unless(v1 != v2 and v1 + v2 == 180)
        q = ("Two parallel lines are crossed by a third straight line. Two angles between the parallel lines, on the same side of the third line, are %s and %s. What is the value of x?"
             % (shown_q(a, p), shown_q(b, qq)))
        wrong = [
            slip_x(F(qq - p, a - b), "This sets the two angles equal. Angles on the same side between parallel lines add up to 180.",
                   "(%d − %d) ÷ (%d − %d)" % (qq, p, a, b)),
            slip_x(F(360 - C, A), "This uses 360. These two angles add up to 180.", "(360 − %d) ÷ %d" % (C, A)),
            slip_x(F(90 - C, A) if C < 90 else 0, "This uses 90. These two angles add up to 180.", "(90 − %d) ÷ %d" % (C, A)),
            slip_x(F(180 - C, A - 1), "This counts one x too few. There are %d x's in all." % A, "(180 − %d) ÷ %d" % (C, A - 1)),
        ]
        hints = [
            "Two angles between parallel lines, on the same side of the crossing line, add up to 180°.",
            "Write %s + %s = 180, then put like parts together." % (term(a, p), term(b, qq)),
            "A similar one: 2x + 10 and x + 20 on the same side give 3x + 30 = 180, so x = 50.",
        ]
        steps = ["Same-side angles between parallel lines: %s + %s = 180." % (term(a, p), term(b, qq)),
                 "So %s = 180." % term(A, C),
                 "%dx = 180 − %d = %d." % (A, C, 180 - C),
                 "x = %d ÷ %d = %s." % (180 - C, A, n(x))]
        intro = [
            B("Two parallel lines are crossed by a third line. Two angles between them, on the same side, are %s and %s degrees. We want x." % (said(a, p), said(b, qq)),
              W("q", "Same-side angles: %s and %s" % (shown(a, p), shown(b, qq)), "given", True), W("q2", "x = ?", label=True)),
            B("Angles on the same side, between the parallel lines, make a C shape. What do they add up to?",
              ask=ASK(["180°", "they are equal", "90°"], 0, "They make a C shape, and together they make 180 degrees.", rot=k)),
        ]
        checks = [B("Check: put %s back in. The angles are %s and %s, which make 180." % (n(x), n(v1), n(v2)),
                    W("c1", "%s + %s = 180" % (n(v1), n(v2))))]
        beats = sum_lesson(intro, terms, 180, x, k, checks,
                           "So with parallel lines: Z-shaped pairs are equal, C-shaped pairs make 180.")
        note = "Yes! Same-side angles make 180, so %s = 180 and x = %s." % (term(A, C), n(x))
        return tpl, flow_item(q=q, x=x, ans_note=note, wrong=wrong, hints=hints, steps=steps, beats=beats,
                              key=("parB", a, b, p, qq))
    tpl = "ab"[k % 2]
    if tpl == "a":
        # Two alternate angles add up to s: each obtuse angle (the round-3 'parallel' shape).
        s = rng.choice(range(60, 171, 4))
        half = F(s, 2)
        retry_unless(pos_whole(half) and half < 90)
        obt = 180 - half
        need(obt + half == 180 and half * 2 == s, "alternate sum two ways")
        q = ("A straight line crosses two parallel lines. An angle at the first crossing and its alternate angle at the second crossing add up to %d°. What is the size of each obtuse angle formed at the crossings?" % s)
        wrong = [
            (deg(half), "This is each of the alternate angles, the acute ones. The question asks for the obtuse angles.", "%d ÷ 2" % s),
            (deg(180 - s), "This takes the whole %d from 180. The %d is two angles together, not one." % (s, s), "180 − %d" % s),
            (deg(360 - s), "This takes %d from a full turn. Each obtuse angle sits with one acute angle on a straight line." % s, "360 − %d" % s),
            (deg(s), "This is the two alternate angles together, not one angle.", "%d" % s),
        ]
        hints = [
            "Alternate angles between parallel lines are equal.",
            "Share %d° between the two equal angles, then use the straight line." % s,
            "A similar one: two alternate angles make 100°, so each is 50°, and each obtuse angle is 180 − 50 = 130°.",
        ]
        steps = ["Alternate angles are equal: each is %d ÷ 2 = %s°." % (s, n(half)),
                 "Each obtuse angle sits beside one on a straight line: 180 − %s = %s°." % (n(half), n(obt)),
                 "So each obtuse angle is %s°." % n(obt)]
        beats = [
            B("A straight line crosses two parallel lines. An angle at the first crossing and its alternate angle at the second add up to %d degrees." % s,
              W("q", "Two alternate angles add up to %d°. Each obtuse angle?" % s, "given", True)),
            B("What do we know about a pair of alternate angles between parallel lines?",
              ask=ASK(["they are equal", "they add up to 180", "one is double the other"], 0,
                      "Alternate angles make a Z shape, and they are equal.", rot=k)),
            B("Alternate angles are equal. Two equal angles add up to %d, so each one is %d divided by 2, which is %s degrees." % (s, s, n(half)),
              W("s1", "%d ÷ 2 = %s" % (s, n(half)))),
            B("Now read the question again. It asks for the obtuse angles, the ones bigger than a right angle. %s is acute, so we are not done yet." % n(half),
              MARK("q", "obtuse", "underline")),
            B("At each crossing, an obtuse angle sits beside a %s degree angle on a straight line. Together they make 180." % n(half),
              W("l1", "%s° + obtuse angle = 180°" % n(half), label=True)),
            B("180 minus %s is %s. Each obtuse angle is %s degrees." % (n(half), n(obt), n(obt)),
              W("ans", "180 − %s = %s" % (n(half), n(obt)), "answer"), MARK("ans", n(obt))),
            B("Two traps to dodge. %s is the acute angle at the crossings, and %d is two angles added together, not one angle." % (n(half), s)),
            B("Check: %s is bigger than a right angle, so it is obtuse. And %s plus %s is 180, a straight line." % (n(obt), n(half), n(obt)),
              W("c1", "%s + %s = 180" % (n(half), n(obt)))),
            B("So at parallel lines there are only two sizes of angle, an acute one and an obtuse one, and together they make 180."),
        ]
        note = "Yes! Each alternate angle is %d ÷ 2 = %s°, so each obtuse angle is 180 − %s = %s°." % (s, n(half), n(half), n(obt))
        return tpl, item(q=q, ans=deg(obt), ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("parH-a", s))
    # Same-side (co-interior) angles, one is m times the other: the larger.
    m = rng.choice([2, 3, 4, 5, 8, 9])
    small = F(180, m + 1)
    retry_unless(pos_whole(small))
    big = m * small
    need(big + small == 180, "co-interior parts two ways")
    q = ("Two parallel lines are crossed by a third straight line. Of the two angles between the parallel lines on the same side of the third line, one is %d times the other. What is the larger angle?" % m)
    wrong = [
        (deg(small), "This is the smaller angle. The question asks for the larger one.", "180 ÷ (%d + 1)" % m),
        (deg(m * F(180, m)), "This shares 180 into %d parts. The smaller angle is one more part: %d + 1 parts in all." % (m, m), "%d × 180 ÷ %d" % (m, m))
        if whole(F(180, m)) and m * F(180, m) != 180 else (deg(m * F(90, m + 1)), "This uses 90. Same-side angles between parallel lines make 180.", "%d × 90 ÷ (%d + 1)" % (m, m)),
        (deg(m * F(90, m + 1)), "This uses 90. Same-side angles between parallel lines make 180.", "%d × 90 ÷ (%d + 1)" % (m, m)),
        (deg(m * F(360, m + 1)) if m * F(360, m + 1) < 360 else deg(F(360, m + 1)),
         "This uses 360. Same-side angles between parallel lines make 180.",
         "%d × 360 ÷ (%d + 1)" % (m, m) if m * F(360, m + 1) < 360 else "360 ÷ (%d + 1)" % m),
    ]
    retry_unless(all((F(x[0][:-1]) * 10).denominator == 1 for x in wrong))
    hints = [
        "Same-side angles between parallel lines add up to 180°.",
        "Call the smaller angle 1 part. The larger is %d parts, so %d + 1 parts make 180°." % (m, m),
        "A similar one: one is 2 times the other, so 3 parts make 180°. One part is 60°, and the larger is 120°.",
    ]
    steps = ["Same-side angles make 180°: 1 part + %d parts = %d parts." % (m, m + 1),
             "One part = 180 ÷ %d = %s°." % (m + 1, n(small)),
             "Larger angle = %d × %s = %s°." % (m, n(small), n(big)),
             "So the larger angle is %s°." % n(big)]
    beats = [
        B("Two parallel lines are crossed by a third line. Of the two angles between them on the same side, one is %d times the other. We want the larger." % m,
          W("q", "Same-side angles, one = %d × the other" % m, "given", True), W("q2", "Larger angle = ?", label=True)),
        B("Angles between parallel lines on the same side make a C shape. What do they add up to?",
          ask=ASK(["180°", "90°", "they are equal"], 0, "A C-shaped pair makes 180 degrees.", rot=k)),
        B("Call the smaller angle 1 part. The larger is %d parts." % m,
          W("l1", "smaller = 1 part, larger = %d parts" % m, label=True)),
        B("How many parts make the 180?",
          ask=ASK(["%d parts" % (m + 1), "%d parts" % m, "2 parts"], 0, "The larger takes %d parts and the smaller 1 more." % m, rot=k + 1)),
        B("1 plus %d is %d parts, and they make 180 degrees." % (m, m + 1), W("s1", "1 + %d = %d" % (m, m + 1))),
        B("One part is 180 divided by %d, which is %s degrees." % (m + 1, n(small)), W("s2", "180 ÷ %d = %s" % (m + 1, n(small)))),
        B("The larger angle is %d parts: %d times %s is %s." % (m, m, n(small), n(big)),
          W("s3", "%d × %s = %s" % (m, n(small), n(big))), W("ans", "Larger angle = %s" % deg(big), "answer", True), MARK("ans", deg(big))),
        B("Check: %s plus %s is 180, and %s is %d times %s." % (n(small), n(big), n(big), m, n(small)),
          W("c1", "%s + %s = 180" % (n(small), n(big)))),
        B("So with a C-shaped pair, the parts share 180 degrees. Count every part, the small angle too."),
    ]
    note = "Yes! %d parts make 180°, so one part is %s° and the larger angle is %d × %s = %s°." % (m + 1, n(small), m, n(small), n(big))
    return tpl, item(q=q, ans=deg(big), ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("parH-b", m))


# ── 6. One angle so many times the other; angles in a ratio ──────────────────

def t_ratio(rng, k, hard):
    if not hard:
        tpl = "ab"[k % 2]
        m = rng.choice([2, 3, 4, 5, 8, 9] if tpl == "a" else [2, 4, 5, 8, 9])
        total = 180 if tpl == "a" else 90
        small = F(total, m + 1)
        retry_unless(pos_whole(small))
        big = m * small
        asks_big = rng.random() < 0.6
        ans = big if asks_big else small
        need(big + small == total, "parts two ways")
        if tpl == "a":
            q = "Two angles lie side by side on a straight line. One of them is %d times the other. What is the %s angle?" % (m, "larger" if asks_big else "smaller")
        else:
            q = "Two angles together make a right angle. One of them is %d times the other. What is the %s angle?" % (m, "larger" if asks_big else "smaller")
        other = small if asks_big else big
        wrong = [
            (deg(other), "This is the %s angle. The question asks for the %s one." % ("smaller" if asks_big else "larger", "larger" if asks_big else "smaller"),
             ("%d ÷ (%d + 1)" % (total, m)) if asks_big else ("%d × %d ÷ (%d + 1)" % (m, total, m))),
        ]
        if not asks_big and (F(total, m) * 10).denominator == 1:
            wrong.append((deg(F(total, m)),
                          "This shares %d into %d parts. The smaller angle is 1 part and the larger %d, so there are %d parts." % (total, m, m, m + 1),
                          "%d ÷ %d" % (total, m)))
        other_total = 90 if total == 180 else 180
        v = F(other_total, m + 1) * (m if asks_big else 1)
        if (v * 10).denominator == 1 and v < 360:
            wrong.append((deg(v), "This uses %d. %s" % (other_total, "Angles on a straight line make 180." if total == 180 else "A right angle is 90."),
                          ("%d × %d ÷ (%d + 1)" % (m, other_total, m)) if asks_big else "%d ÷ (%d + 1)" % (other_total, m)))
        v = F(360, m + 1) * (m if asks_big else 1)
        if (v * 10).denominator == 1 and v < 360:
            wrong.append((deg(v), "This uses 360. %s" % ("Angles on a straight line make 180." if total == 180 else "A right angle is 90."),
                          ("%d × 360 ÷ (%d + 1)" % (m, m)) if asks_big else "360 ÷ (%d + 1)" % m))
        wrong.append((deg(F(total, 2)), "This shares %d equally. One angle is %d times the other, so the two parts are not the same size." % (total, m), "%d ÷ 2" % total))
        word = "a straight line" if total == 180 else "a right angle"
        hints = [
            "The two angles together make %d°." % total,
            "Call the smaller angle x. Then the larger is %dx, and x + %dx = %d." % (m, m, total),
            "A similar one: on a line, one angle is 3 times the other. 4 parts make 180°, so the smaller is 45° and the larger 135°.",
        ]
        steps = ["Smaller = x, larger = %dx, and x + %dx = %d." % (m, m, total),
                 "%dx = %d, so x = %d ÷ %d = %s." % (m + 1, total, total, m + 1, n(small)),
                 ("Larger = %d × %s = %s°." % (m, n(small), n(big))) if asks_big else "The smaller angle is %s°." % n(small)]
        if asks_big:
            steps.append("So the larger angle is %s°." % n(big))
        beats = [
            B("Two angles make %s, and one is %d times the other. We want the %s angle." % (word, m, "larger" if asks_big else "smaller"),
              W("q", "Two angles make %d°. One = %d × the other." % (total, m), "given", True),
              W("q2", "%s angle = ?" % ("Larger" if asks_big else "Smaller"), label=True),
              FIG("f1", {"kind": "angles", "layout": "onLine" if total == 180 else "inRightAngle",
                         "parts": [{"label": "x"}, {"label": "%dx" % m}]})),
            B("Call the smaller angle x. Then the larger one is %d x. What do they add up to?" % m,
              ask=ASK(["%d°" % total, "%d°" % other_total, "360°" if total == 180 else "45°"], 0,
                      "They make %s, which is %d degrees." % (word, total), rot=k)),
            B("So x plus %d x is %d. That is %d x altogether." % (m, total, m + 1),
              W("s1", "1 + %d = %d" % (m, m + 1))),
            B("%d equal parts share %d degrees. One part is %d divided by %d, which is %s." % (m + 1, total, total, m + 1, n(small)),
              W("s2", "%d ÷ %d = %s" % (total, m + 1, n(small)))),
        ]
        if asks_big:
            beats.append(B("The larger angle is %d parts: %d times %s is %s." % (m, m, n(small), n(big)),
                           W("s3", "%d × %s = %s" % (m, n(small), n(big))),
                           W("ans", "Larger angle = %s" % deg(big), "answer", True), MARK("ans", deg(big))))
        else:
            beats.append(B("So the smaller angle is %s degrees." % n(small),
                           W("ans", "Smaller angle = %s" % deg(small), "answer", True), MARK("ans", deg(small))))
        beats += [
            B("Check: %s plus %s is %d, and %s is %d times %s." % (n(small), n(big), total, n(big), m, n(small)),
              W("c1", "%s + %s = %d" % (n(small), n(big), total))),
            B("So when one angle is so many times another, count the parts: the small angle is one part too."),
        ]
        note = "Yes! %d parts make %d°, so one part is %s°%s." % (m + 1, total, n(small),
                                                              (" and the larger is %d × %s = %s°" % (m, n(small), n(big))) if asks_big else "")
        return tpl, item(q=q, ans=deg(ans), ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                         key=("ratio", tpl, m, asks_big))
    # Hard: three angles in a ratio, on a line or round a point.
    tpl = "ab"[k % 2]
    total = 180 if tpl == "a" else 360
    r = sorted(rng.sample(range(1, 10), 3))
    retry_unless(len(set(r)) == 3)
    S = sum(r)
    part = F(total, S)
    retry_unless(pos_whole(part))
    angs = [x * part for x in r]
    retry_unless(all(a < 180 for a in angs) or tpl == "b")
    retry_unless(angs[2] != 180)
    big = angs[2]
    need(sum(angs) == total and big == r[2] * total / S, "ratio two ways")
    where = "lie side by side along a straight line" if tpl == "a" else "meet at a point and fill the whole turn"
    q = "Three angles %s. They are in the ratio %d : %d : %d. What is the largest angle?" % (where, r[0], r[1], r[2])
    other = 360 if total == 180 else 180
    wrong = [
        (deg(r[2] * F(other, S)), "This uses %d. %s" % (other, "Angles on a straight line make 180." if total == 180 else "Angles round a point make 360."),
         "%d × %d ÷ %d" % (r[2], other, S)),
        (deg(part), "This is one part. The largest angle is %d parts." % r[2], "%d ÷ %d" % (total, S)),
        (deg(angs[0]), "This is the smallest angle. The question asks for the largest.", "%d × %d ÷ %d" % (r[0], total, S)),
        (deg(F(total, r[2])), "This shares %d by the largest number of the ratio. Share by the total of the ratio, %d." % (total, S),
         "%d ÷ %d" % (total, r[2])),
    ]
    retry_unless(all((F(x[0][:-1]) * 10).denominator == 1 for x in wrong))
    hints = [
        "Angles %s add up to %d°." % ("on a straight line" if total == 180 else "round a point", total),
        "The ratio has %d + %d + %d parts in all. Find one part first." % tuple(r),
        "A similar one: angles on a line in the ratio 1 : 2 : 3 make 6 parts, so one part is 30° and the largest is 90°.",
    ]
    steps = ["Parts in all: %d + %d + %d = %d." % (r[0], r[1], r[2], S),
             "One part = %d ÷ %d = %s°." % (total, S, n(part)),
             "Largest angle = %d × %s = %s°." % (r[2], n(part), n(big)),
             "So the largest angle is %s°." % n(big)]
    beats = [
        B("Three angles %s, in the ratio %d to %d to %d. We want the largest." % (where, r[0], r[1], r[2]),
          W("q", "Ratio %d : %d : %d, %s" % (r[0], r[1], r[2], "on a straight line" if total == 180 else "round a point"), "given", True),
          W("q2", "Largest angle = ?", label=True),
          FIG("f1", {"kind": "barModel", "bars": [{"segments": [{"units": x, "label": "%d parts" % x if x > 1 else "1 part"} for x in r],
                                                   "brace": "%d°" % total}]})),
        B("First, what do these three angles add up to?",
          ask=ASK(["%d°" % total, "%d°" % other, "90°"], 0,
                  "%s" % ("A straight line is a half turn, 180 degrees." if total == 180 else "All the way round is a full turn, 360 degrees."), rot=k)),
        B("The ratio counts parts: %d plus %d plus %d is %d parts." % tuple(r + [S]), W("s1", "%d + %d + %d = %d" % tuple(r + [S]))),
        B("%d parts share %d degrees. Which sum gives one part?" % (S, total),
          ask=ASK(["%d ÷ %d" % (total, S), "%d ÷ %d" % (total, r[2]), "%d × %d" % (total, S)], 0,
                  "Share the whole %d among all %d parts." % (total, S), rot=k + 1)),
        B("%d divided by %d is %s degrees for one part." % (total, S, n(part)), W("s2", "%d ÷ %d = %s" % (total, S, n(part)))),
        B("The largest angle is %d parts: %d times %s is %s." % (r[2], r[2], n(part), n(big)),
          W("s3", "%d × %s = %s" % (r[2], n(part), n(big))), W("ans", "Largest angle = %s" % deg(big), "answer", True), MARK("ans", deg(big))),
        B("Check: the three angles are %s, %s and %s, and they add up to %d." % (n(angs[0]), n(angs[1]), n(angs[2]), total),
          W("c1", "%s + %s + %s = %d" % (n(angs[0]), n(angs[1]), n(angs[2]), total))),
        B("So for a ratio, add the parts, find one part, then multiply by the parts you want."),
    ]
    note = "Yes! %d parts make %d°, so one part is %s° and the largest is %d × %s = %s°." % (S, total, n(part), r[2], n(part), n(big))
    return tpl, item(q=q, ans=deg(big), ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("ratioH", tpl, tuple(r)))


# ── 7. The angles of a quadrilateral ─────────────────────────────────────────

def t_quad(rng, k, hard):
    if not hard:
        tpl = "ab"[k % 2]
        if tpl == "a":
            m1, m2 = rng.choice([(2, 3), (2, 4), (3, 4), (2, 2), (3, 3)])
            c = rng.choice(range(60, 121, 5))
            terms = [(1, 0), (m1, 0), (m2, 0), (0, c)]
            A, C = collect(terms)
            x = F(360 - C, A)
            retry_unless(pos_whole(x))
            vals = [a * x + b for a, b in terms]
            retry_unless(all(0 < v < 180 for v in vals))
            need(sum(vals) == 360, "quadrilateral angles two ways")
            shape = rng.choice(["A quadrilateral", "A four-sided plot of land", "A kite-shaped frame"])
            q = "%s has angles of %s. What is the value of x?" % (shape, listing([shown_q(a, b) for a, b in terms]))
            wrong = [
                slip_x(F(180 - c, A), "This uses 180, the angle sum of a triangle. A quadrilateral's angles add up to 360.", "(180 − %d) ÷ %d" % (c, A)),
                slip_x(F(360 - c, m1 + m2), "This misses the lone x. There are %d x's in all." % A, "(360 − %d) ÷ %d" % (c, m1 + m2)),
                slip_x(F(360, A), "This forgets the %d° angle." % c, "360 ÷ %d" % A),
                slip_x(F(360 + c, A), "This adds %d instead of taking it away." % c, "(360 + %d) ÷ %d" % (c, A)),
            ]
            hints = [
                "The four angles of any quadrilateral add up to 360°.",
                "Write %s = 360, then put the x's together." % chain(terms),
                "A similar one: angles of x, 2x, 3x and 60 degrees give 6x + 60 = 360, so 6x = 300 and x = 50.",
            ]
            steps = ["Angles of a quadrilateral: %s = 360." % chain(terms),
                     "So %s = 360." % term(A, C),
                     "%dx = 360 − %d = %d." % (A, c, 360 - c),
                     "x = %d ÷ %d = %s." % (360 - c, A, n(x))]
            intro = [
                B("A quadrilateral has angles %s. We want x." % listing([said(a, b) + ("" if a else " degrees") for a, b in terms]),
                  W("q", "Quadrilateral: %s" % ", ".join(shown(a, b) for a, b in terms), "given", True), W("q2", "x = ?", label=True)),
                B("What do the four angles of a quadrilateral add up to?",
                  ask=ASK(["360°", "180°", "90°"], 0, "A quadrilateral splits into two triangles, so its angles make 2 times 180, which is 360.", rot=k)),
            ]
            checks = [B("Check: put %s back in. The angles are %s, and they add up to 360." % (n(x), listing([n(v) for v in vals])),
                        W("c1", "%s = 360" % " + ".join(n(v) for v in vals)))]
            beats = sum_lesson(intro, terms, 360, x, k, checks,
                               "So for a quadrilateral, all four angles make 360: write them equal to 360 and solve.")
            note = "Yes! The angles add to 360, so %s = 360 and x = %s." % (term(A, C), n(x))
            return tpl, flow_item(q=q, x=x, ans_note=note, wrong=wrong, hints=hints, steps=steps, beats=beats,
                                  key=("quadA", tuple(terms)))
        # Three angles given, one of them "a right angle" in words: the fourth.
        a1 = rng.choice(range(65, 131, 5))
        a2 = rng.choice(range(55, 121, 5))
        fourth = 360 - 90 - a1 - a2
        retry_unless(30 <= fourth < 180 and fourth not in (a1, a2, 90))
        need(fourth + 90 + a1 + a2 == 360, "fourth angle two ways")
        name, he, his, him = person(rng)
        q = ("%s draws a quadrilateral. One of its angles is a right angle, and two others are %d° and %d°. What is the fourth angle?"
             % (name, a1, a2))
        wrong = [
            (deg(360 - a1 - a2), "This forgets the right angle. It is 90°, and it counts towards the 360.", "360 − %d − %d" % (a1, a2)),
            (deg(fourth - 90) if fourth > 90 else deg(180 - a1 - a2 + 90) if 180 - a1 - a2 + 90 > 0 else deg(fourth + 90),
             "This takes the right angle away twice." if fourth > 90 else
             ("This uses 180 for the angle sum. A quadrilateral's angles add up to 360." if 180 - a1 - a2 + 90 > 0 else
              "This adds the right angle instead of taking it away."),
             "360 − 90 − 90 − %d − %d" % (a1, a2) if fourth > 90 else
             ("180 + 90 − %d − %d" % (a1, a2) if 180 - a1 - a2 + 90 > 0 else "360 + 90 − %d − %d" % (a1, a2))),
            (deg(fourth + 90), "This adds the right angle instead of taking it away.", "360 + 90 − 90 − %d − %d" % (a1, a2)),
            (deg(180 - fourth), "This is the angle that would sit beside the fourth angle on a straight line, not the fourth angle.",
             "180 − (360 − 90 − %d − %d)" % (a1, a2)),
        ]
        hints = [
            "The four angles of a quadrilateral add up to 360°. A right angle is 90°.",
            "Add the three angles you know, then take the total from 360.",
            "A similar one: a right angle, 100° and 80° make 270°, so the fourth angle is 360 − 270 = 90°.",
        ]
        steps = ["A right angle is 90°. Three angles: 90 + %d + %d = %d." % (a1, a2, 90 + a1 + a2),
                 "Fourth angle = 360 − %d = %d°." % (90 + a1 + a2, fourth),
                 "So the fourth angle is %d°." % fourth]
        terms = [(0, 90), (0, a1), (0, a2), (1, 0)]
        intro = [
            B("%s's quadrilateral has a right angle, an angle of %d degrees and one of %d degrees. We want the fourth angle." % (name, a1, a2),
              W("q", "Quadrilateral: right angle, %d°, %d°, ?" % (a1, a2), "given", True), W("q2", "Fourth angle = ?", label=True)),
            B("The right angle is written in words. How many degrees is it?",
              ask=ASK(["90°", "180°", "360°"], 0, "A right angle is a square corner, 90 degrees.", rot=k)),
            B("So the angles are 90, %d and %d degrees. Call the fourth angle x." % (a1, a2),
              W("l1", "Angles: 90°, %d°, %d° and x" % (a1, a2), label=True)),
            B("What do the four angles of a quadrilateral add up to?",
              ask=ASK(["360°", "180°", "270°"], 0, "A quadrilateral splits into two triangles: 2 times 180 is 360.", rot=k + 1)),
        ]
        checks = [B("Check: 90 plus %d plus %d plus %d is 360." % (a1, a2, fourth), W("c1", "90 + %d + %d + %d = 360" % (a1, a2, fourth)))]
        beats = sum_lesson(intro, terms, 360, F(fourth), k + 2, checks,
                           "So the fourth angle is %d degrees. Read every angle, even one given in words, and make all four add up to 360." % fourth)
        note = "Yes! 90 + %d + %d = %d, and 360 − %d = %d°." % (a1, a2, 90 + a1 + a2, 90 + a1 + a2, fourth)
        it = item(q=q, ans=deg(fourth), ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                  key=("quadB", a1, a2))
        it["lesson"]["check"] = {"variable": "x", "value": str(fourth)}
        return tpl, it
    tpl = "cba"[k % 3]
    if tpl == "c":
        # Hard: four angles written with a letter, one of them taken away.
        p = rng.choice(range(10, 41, 5))
        qq = rng.choice(range(10, 41, 5))
        r = rng.choice(range(5, 31, 5))
        c = rng.choice(range(70, 121, 5))
        terms = [(2, p), (3, -qq), (1, r), (0, c)]
        A, C = collect(terms)
        x = F(360 - C, A)
        retry_unless(pos_whole(x))
        vals = [a * x + b for a, b in terms]
        retry_unless(all(0 < v < 180 for v in vals) and len(set(vals)) == 4)
        need(sum(vals) == 360 and A * x + C == 360, "quadrilateral letter angles two ways")
        q = ("The four angles of a quadrilateral are %s. What is the value of x?"
             % listing([shown_q(a, b) for a, b in terms]))
        wrong = [
            slip_x(F(360 - (p + qq + r + c), A), "This adds the %d. In %s the %d is taken away." % (qq, term(3, -qq), qq),
                   "(360 − (%d + %d + %d + %d)) ÷ %d" % (p, qq, r, c, A)),
            slip_x(F(180 - C, A), "This uses 180, the angle sum of a triangle. A quadrilateral's angles add up to 360.",
                   "(180 − %d) ÷ %d" % (C, A)),
            slip_x(F(360 - C, A - 1), "This misses the lone x in %s. There are 2 + 3 + 1 = %d x's." % (term(1, r), A),
                   "(360 − %d) ÷ %d" % (C, A - 1)),
            slip_x(F(360 - (p - qq + r), A), "This forgets the %d° angle. All four angles make the 360." % c,
                   "(360 − (%d − %d + %d)) ÷ %d" % (p, qq, r, A)),
        ]
        hints = [
            "The four angles of a quadrilateral add up to 360°.",
            "Add all four angles, put the x's together and the plain numbers together. Watch the one that is taken away.",
            "A similar one: angles of (x + 10), (2x − 10), 3x and 60 degrees give 6x + 60 = 360, so 6x = 300 and x = 50.",
        ]
        steps = ["Angles of a quadrilateral: %s = 360." % chain(terms),
                 "Put like parts together: %s." % tidy(A, C, 360),
                 "%dx = 360 − %d = %s." % (A, C, n(360 - C)),
                 "x = %s ÷ %d = %s." % (n(360 - C), A, n(x))]
        intro = [
            B("A quadrilateral has angles %s. We want x." % listing([said(a, b) + ("" if a else " degrees") for a, b in terms]),
              W("q", "Quadrilateral: %s" % ", ".join(shown(a, b) for a, b in terms), "given", True), W("q2", "x = ?", label=True)),
            B("What do the four angles of a quadrilateral add up to?",
              ask=ASK(["360°", "180°", "90°"], 0, "A quadrilateral splits into two triangles, so its angles make 2 times 180, which is 360.", rot=k)),
        ]
        checks = [B("Check: put %s back in. The angles are %s, and they add up to 360." % (n(x), listing([n(v) for v in vals])),
                    W("c1", "%s = 360" % " + ".join(n(v) for v in vals)))]
        beats = sum_lesson(intro, terms, 360, x, k, checks,
                           "So add all four angles with care: a number taken away inside one angle is still taken away.")
        note = "Yes! The angles add to 360, so %s = 360 and x = %s." % (term(A, C), n(x))
        return tpl, flow_item(q=q, x=x, ans_note=note, wrong=wrong, hints=hints, steps=steps, beats=beats,
                              key=("quadC", tuple(terms)))
    # Hard: four angles in a ratio; the largest, or the largest minus the smallest.
    r = sorted(rng.sample(range(1, 10), 4))
    S = sum(r)
    part = F(360, S)
    retry_unless(pos_whole(part))
    angs = [x * part for x in r]
    retry_unless(all(a < 180 for a in angs))
    need(sum(angs) == 360, "quad ratio two ways")
    if tpl == "a":
        ans = angs[3]
        q = "The angles of a quadrilateral are in the ratio %d : %d : %d : %d. What is the largest angle?" % tuple(r)
        wrong = [
            (deg(r[3] * F(180, S)), "This uses 180, the angle sum of a triangle. A quadrilateral's angles make 360.", "%d × 180 ÷ %d" % (r[3], S)),
            (deg(part), "This is one part. The largest angle is %d parts." % r[3], "360 ÷ %d" % S),
            (deg(angs[0]), "This is the smallest angle. The question asks for the largest.", "%d × 360 ÷ %d" % (r[0], S)),
            (deg(F(360, r[3])), "This shares 360 by the largest number. Share by the total of the ratio, %d." % S, "360 ÷ %d" % r[3]),
        ]
        last = "Largest angle = %d × %s = %s°." % (r[3], n(part), n(ans))
        ask_words = "largest angle"
    else:
        ans = angs[3] - angs[0]
        q = ("The angles of a quadrilateral are in the ratio %d : %d : %d : %d. What is the difference between its largest and smallest angles?" % tuple(r))
        wrong = [
            (deg((r[3] - r[0]) * F(180, S)), "This uses 180, the angle sum of a triangle. A quadrilateral's angles make 360.",
             "(%d − %d) × 180 ÷ %d" % (r[3], r[0], S)),
            (deg(angs[3]), "This is the largest angle. The question asks how much bigger it is than the smallest.", "%d × 360 ÷ %d" % (r[3], S)),
            (deg(r[3] - r[0]), "This is the difference in parts. Each part is %s°, so multiply." % n(part), "%d − %d" % (r[3], r[0])),
            (deg(angs[3] + angs[0]), "This adds the largest and smallest angles instead of taking one from the other.",
             "(%d + %d) × 360 ÷ %d" % (r[3], r[0], S)),
        ]
        last = "Difference = (%d − %d) × %s = %s°." % (r[3], r[0], n(part), n(ans))
        ask_words = "difference"
    retry_unless(all((F(x[0][:-1]) * 10).denominator == 1 and F(x[0][:-1]) > 0 for x in wrong))
    hints = [
        "The four angles of a quadrilateral add up to 360°.",
        "Add the numbers of the ratio to count the parts, then find one part.",
        "A similar one: ratio 1 : 2 : 3 : 4 makes 10 parts, so one part is 36° and the largest angle is 144°.",
    ]
    steps = ["Parts: %d + %d + %d + %d = %d." % tuple(r + [S]),
             "One part = 360 ÷ %d = %s°." % (S, n(part)),
             last,
             "So the %s is %s°." % ("largest angle" if tpl == "a" else "difference", n(ans))]
    beats = [
        B("A quadrilateral's angles are in the ratio %d to %d to %d to %d. We want the %s." % tuple(r + [ask_words]),
          W("q", "Quadrilateral, angles %d : %d : %d : %d" % tuple(r), "given", True),
          W("q2", ("Largest angle = ?" if tpl == "a" else "Largest − smallest = ?"), label=True)),
        B("What do the four angles of a quadrilateral add up to?",
          ask=ASK(["360°", "180°", "90°"], 0, "A quadrilateral splits into two triangles: 2 times 180 is 360.", rot=k)),
        B("The ratio counts parts: %d plus %d plus %d plus %d is %d parts." % tuple(r + [S]), W("s1", "%d + %d + %d + %d = %d" % tuple(r + [S]))),
        B("One part is 360 divided by %d, which is %s degrees." % (S, n(part)), W("s2", "360 ÷ %d = %s" % (S, n(part)))),
    ]
    if tpl == "a":
        beats.append(B("The largest angle is %d parts: %d times %s is %s." % (r[3], r[3], n(part), n(ans)),
                       W("s3", "%d × %s = %s" % (r[3], n(part), n(ans))), W("ans", "Largest angle = %s" % deg(ans), "answer", True), MARK("ans", deg(ans))))
    else:
        beats.append(B("Which sum gives the difference between the largest and the smallest?",
                       ask=ASK(["(%d − %d) × %s" % (r[3], r[0], n(part)), "%d − %d" % (r[3], r[0]), "(%d + %d) × %s" % (r[3], r[0], n(part))], 0,
                               "The largest is %d parts and the smallest %s, so the gap is %d minus %d parts, each %s degrees." % (r[3], "1 part" if r[0] == 1 else "%d parts" % r[0], r[3], r[0], n(part)),
                               rot=k + 1)))
        beats.append(B("%d minus %d is %d parts, and %d times %s is %s." % (r[3], r[0], r[3] - r[0], r[3] - r[0], n(part), n(ans)),
                       W("s3", "%d − %d = %d" % (r[3], r[0], r[3] - r[0])), W("s4", "%d × %s = %s" % (r[3] - r[0], n(part), n(ans))),
                       W("ans", "Difference = %s" % deg(ans), "answer", True), MARK("ans", deg(ans))))
    beats += [
        B("Check: the angles are %s, %s, %s and %s, which add up to 360." % tuple(n(a) for a in angs),
          W("c1", "%s + %s + %s + %s = 360" % tuple(n(a) for a in angs))),
        B("So with a ratio: count the parts, find one part, then take as many parts as the question needs."),
    ]
    note = "Yes! %d parts make 360°, so one part is %s°, and %s" % (S, n(part), last[0].lower() + last[1:])
    return tpl, item(q=q, ans=deg(ans), ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("quadH", tpl, tuple(r)))


# ── 8. Clock hands ───────────────────────────────────────────────────────────

def clock_angle(h, m):
    """The smaller angle between the hands at h:m (Fraction), worked from the hands' places."""
    hour = F(30 * (h % 12)) + F(m, 2)
    minute = F(6 * m)
    d = abs(hour - minute)
    return min(d, 360 - d), hour, minute


def t_clock(rng, k, hard):
    if not hard:
        tpl = "abc"[k % 3]
        if tpl == "a":
            h, m = rng.choice(range(1, 12)), 30
        elif tpl == "b":
            h, m = rng.choice(range(1, 12)), rng.choice([10, 20, 40, 50])
        else:
            h, m = rng.choice(range(1, 12)), rng.choice([15, 45])
    else:
        tpl = "ab"[k % 2]
        h, m = rng.choice(range(1, 12)), rng.choice([x for x in range(2, 59, 2) if x % 10 != 0 and x not in (30,)])
    ang, hour, minute = clock_angle(h, m)
    retry_unless(ang != 0 and ang != 180 and (ang * 2).denominator == 1)
    # Second way: |30h − 11m/2|, folded to the smaller side.
    d2 = abs(F(30 * h) - F(11 * m, 2))
    d2 = d2 % 360
    need(min(d2, 360 - d2) == ang, "clock angle two ways")
    reflex = hard and tpl == "b"
    ans = 360 - ang if reflex else ang
    retry_unless((ans * 10).denominator == 1)
    place = rng.choice(["the clock tower in the town square", "the school clock", "the clock at the railway station",
                        "the clock on the classroom wall"])
    t = "%d:%02d" % (h, m)
    if reflex:
        q = "What is the reflex angle between the hour hand and the minute hand of %s at %s?" % (place, t)
    else:
        q = "What is the smaller angle between the hour hand and the minute hand of %s at %s?" % (place, t)
    naive = abs(F(30 * h) - F(6 * m))
    naive = min(naive, 360 - naive)
    wrong = []
    if naive != ang:
        wrong.append((deg(360 - naive if reflex else naive),
                      "This leaves the hour hand on the %d. In %d minutes it moves on by half a degree a minute." % (h, m),
                      ("360 − (%s)" if reflex else "%s") % (("30 × %d − 6 × %d" % (h, m)) if 30 * h >= 6 * m else ("6 × %d − 30 × %d" % (m, h)))
                      if naive == abs(F(30 * h) - F(6 * m)) else
                      ("360 − (360 − %s)" if reflex else "360 − %s") % ("(30 × %d − 6 × %d)" % (h, m) if 30 * h >= 6 * m else "(6 × %d − 30 × %d)" % (m, h))))
    if reflex:
        wrong.append((deg(ang), "This is the smaller angle. The reflex angle is the bigger one, the rest of the full turn.",
                      "360 − (360 − %s)" % n(ang) if False else n(ang)))
    else:
        wrong.append((deg(360 - ang), "This is the reflex angle, the long way round. The question asks for the smaller angle.", "360 − %s" % n(ang)))
    fast = abs(F(30 * h + m) - F(6 * m))
    fast = min(fast, 360 - fast)
    if fast != ang:
        wrong.append((deg(360 - fast if reflex else fast),
                      "This moves the hour hand 1 degree a minute. It moves only half a degree a minute (30 degrees an hour).",
                      ("360 − " if reflex else "") + ("(30 × %d + %d − 6 × %d)" % (h, m, m) if 30 * h + m >= 6 * m else "(6 × %d − 30 × %d − %d)" % (m, h, m))
                      if fast == abs(F(30 * h + m) - F(6 * m)) else ("360 − " if reflex else "") + "(360 − " + ("(30 × %d + %d − 6 × %d)" % (h, m, m) if 30 * h + m >= 6 * m else "(6 × %d − 30 × %d − %d)" % (m, h, m)) + ")"))
    wrong.append((deg(abs(30 * h - 30 * (m // 5))) if abs(30 * h - 30 * (m // 5)) not in (0,) else deg(1),
                  "This counts 30 degrees for each number between the hands but forgets that the hour hand has moved past the %d." % h,
                  "30 × %d − 30 × %d" % (h, m // 5) if 30 * h >= 30 * (m // 5) else "30 × %d − 30 × %d" % (m // 5, h)))
    # Keep only clean, real slips: drop anything at 0° or at the answer; strict mode rechecks every calc.
    wrong = [w for w in wrong if F(w[0][:-1]) > 0 and w[0] != deg(ans) and (F(w[0][:-1]) * 10).denominator == 1]
    hints = [
        "Find where each hand points, in degrees from the 12, then take the gap.",
        "The minute hand turns 6° a minute. The hour hand turns 30° an hour and half a degree for every minute after the hour.",
        "A similar one: at 3:20 the hour hand is at 90 + 10 = 100° and the minute hand at 120°, so the angle is 20°.",
    ]
    hour_s = "30 × %d + %d ÷ 2 = %s" % (h, m, n(hour))
    steps = ["Hour hand: %s° from the 12." % hour_s,
             "Minute hand: 6 × %d = %d° from the 12." % (m, 6 * m),
             ("Gap = %s − %s = %s°, the smaller way round." % (n(max(hour, minute)), n(min(hour, minute)), n(abs(hour - minute))))
             if abs(hour - minute) <= 180 else
             ("Gap = %s − %s = %s°, more than half a turn, so the smaller way is 360 − %s = %s°." % (
                 n(max(hour, minute)), n(min(hour, minute)), n(abs(hour - minute)), n(abs(hour - minute)), n(ang)))]
    if reflex:
        steps.append("Reflex angle = 360 − %s = %s°." % (n(ang), n(ans)))
    else:
        steps.append("So the smaller angle is %s°." % n(ans))
    beats = [
        B("The time is %d %02d. We want the %s angle between the two hands." % (h, m, "reflex" if reflex else "smaller"),
          W("q", "Time %s" % t, "given", True), W("q2", "%s angle between the hands = ?" % ("Reflex" if reflex else "Smaller"), label=True),
          FIG("f1", {"kind": "clock", "hour": h, "minute": m, "showAngle": True}),
          W("l0", "Full turn 360°: minute hand 60 min, hour hand 12 h", label=True)),
        B("The minute hand goes all the way round, 360 degrees, in 60 minutes. How far does it turn in one minute?",
          ask=ASK(["6°", "30°", "1°"], 0, "360 shared by 60 minutes is 6 degrees a minute.", rot=k)),
        B("So at %d minutes past, the minute hand is %d times 6, which is %d degrees from the 12." % (m, m, 6 * m),
          W("s1", "6 × %d = %d" % (m, 6 * m))),
        B("The hour hand moves 30 degrees each hour. What does it do in the %d minutes after %d o'clock?" % (m, h),
          ask=ASK(["moves half a degree a minute", "stays on the %d" % h, "moves 6° a minute"], 0,
                  "It creeps on: 30 degrees in 60 minutes is half a degree a minute.", rot=k + 1)),
        B("So the hour hand is at 30 times %d, plus half of %d, which is %s degrees." % (h, m, n(hour)),
          W("s2", "30 × %d + %d ÷ 2 = %s" % (h, m, n(hour)))),
    ]
    gap = abs(hour - minute)
    if gap <= 180:
        beats.append(B("The gap between the hands is %s minus %s, which is %s degrees." % (n(max(hour, minute)), n(min(hour, minute)), n(gap)),
                       W("s3", "%s − %s = %s" % (n(max(hour, minute)), n(min(hour, minute)), n(gap)))))
    else:
        beats.append(B("The gap one way is %s degrees, more than half a turn. The smaller way is 360 minus %s, which is %s." % (n(gap), n(gap), n(ang)),
                       W("s3", "%s − %s = %s" % (n(max(hour, minute)), n(min(hour, minute)), n(gap))),
                       W("s3b", "360 − %s = %s" % (n(gap), n(ang)))))
    if reflex:
        beats.append(B("The reflex angle is the long way round: 360 minus %s is %s." % (n(ang), n(ans)),
                       W("s4", "360 − %s = %s" % (n(ang), n(ans))), W("ans", "Reflex angle = %s" % deg(ans), "answer", True), MARK("ans", deg(ans))))
    else:
        beats.append(B("So the smaller angle between the hands is %s degrees." % n(ans),
                       W("ans", "Smaller angle = %s" % deg(ans), "answer", True), MARK("ans", deg(ans))))
    beats += [
        B("Check: the smaller angle and the reflex angle make a full turn. %s plus %s is 360." % (n(ang), n(360 - ang)),
          W("c1", "%s + %s = 360" % (n(ang), n(360 - ang)))),
        B("The usual slip is to leave the hour hand on the hour. It is always creeping towards the next number."),
    ]
    note = ("Yes! The hour hand is at %s° and the minute hand at %d°, so the smaller angle is %s°%s." %
            (n(hour), 6 * m, n(ang), (" and the reflex angle 360 − %s = %s°" % (n(ang), n(ans))) if reflex else ""))
    return tpl, item(q=q, ans=deg(ans), ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats,
                     key=("clock", h, m, reflex))


# ── 9. Turns and directions ──────────────────────────────────────────────────

POINTS = ["North", "North-East", "East", "South-East", "South", "South-West", "West", "North-West"]
POINT_ID = {"North": "N", "North-East": "NE", "East": "E", "South-East": "SE", "South": "S", "South-West": "SW",
            "West": "W", "North-West": "NW"}


def t_turns(rng, k, hard):
    name, he, his, him = person(rng)
    where = rng.choice(["in the school ground", "at the top of a hill", "on the terrace", "at a crossroads in the village"])
    if not hard:
        tpl = "ab"[k % 2]
        start = rng.randrange(8)
        if tpl == "a":
            steps8 = rng.choice([3, 5, 6, 7])
            end = (start + steps8) % 8
            ans = 45 * steps8
            need(ans == ((end - start) % 8) * 45, "clockwise turn two ways")
            q = ("%s stands %s facing %s. Through what angle must %s turn clockwise to face %s?"
                 % (name, where, POINTS[start], he, POINTS[end]))
            wrong = [
                (deg(360 - ans), "This is the anticlockwise turn. The question asks for the clockwise turn.", "360 − 45 × %d" % steps8),
                (deg(90 * steps8) if 90 * steps8 < 360 else deg(30 * steps8),
                 "This counts 90° for each step between the directions on the compass. The eight points are 45° apart." if 90 * steps8 < 360 else
                 "This counts 30° for each step, as on a clock. The eight compass points are 45° apart.",
                 "90 × %d" % steps8 if 90 * steps8 < 360 else "30 × %d" % steps8),
                (deg(30 * steps8), "This counts 30° for each step, as on a clock. The eight compass points are 45° apart.", "30 × %d" % steps8),
            ]
            if ans > 180:
                wrong.append((deg(ans - 180), "This starts counting from %s, the direction opposite %s. The turn starts from %s." % (
                    POINTS[(start + 4) % 8], POINTS[start], POINTS[start]), "45 × %d − 180" % steps8))
            hints = [
                "The eight compass points are 45° apart, going round clockwise: N, NE, E, SE, S, SW, W, NW.",
                "Count the steps clockwise from %s to %s, then multiply by 45°." % (POINTS[start], POINTS[end]),
                "A similar one: from North to South-East clockwise is 3 steps, so 3 × 45 = 135°.",
            ]
            steps_t = ["Clockwise from %s to %s is %d steps of 45°." % (POINTS[start], POINTS[end], steps8),
                       "Turn = %d × 45 = %d°." % (steps8, ans),
                       "So %s turns %d° clockwise." % (he, ans)]
            beats = [
                B("%s faces %s and turns clockwise until facing %s. How big is the turn?" % (name, POINTS[start], POINTS[end]),
                  W("q", "Facing %s, turn clockwise to %s" % (POINTS[start], POINTS[end]), "given", True), W("q2", "Turn = ?", label=True),
                  FIG("f1", {"kind": "compass", "facing": POINT_ID[POINTS[start]]}),
          W("l0", "Full turn 360°, 8 points", label=True)),
                B("There are eight compass points round a full turn. How far apart are two points next to each other?",
                  ask=ASK(["45°", "90°", "30°"], 0, "360 shared by 8 is 45 degrees.", rot=k)),
                B("Now count clockwise from %s to %s. That is %d steps." % (POINTS[start], POINTS[end], steps8),
                  W("l1", "%d steps clockwise" % steps8, label=True)),
                B("%d steps of 45 degrees: %d times 45 is %d." % (steps8, steps8, ans),
                  W("s1", "%d × 45 = %d" % (steps8, ans)), W("ans", "Turn = %s" % deg(ans), "answer", True), MARK("ans", deg(ans))),
                B("Check: the other way round would be 360 minus %d, which is %d. The two ways make a full turn." % (ans, 360 - ans),
                  W("c1", "360 − %d = %d" % (ans, 360 - ans))),
                B("Clockwise and anticlockwise turns to the same place always add up to 360 degrees."),
            ]
            note = "Yes! It is %d steps of 45° clockwise, and %d × 45 = %d°." % (steps8, steps8, ans)
            return tpl, item(q=q, ans=deg(ans), ans_note=note, wrong=wrong, hints=hints, steps=steps_t, lesson_beats=beats,
                             key=("turnA", start, steps8))
        # Two turns: which direction now? (word answer)
        t1 = rng.choice([90, 135, 180, 225, 270])
        t2 = rng.choice([45, 90, 135])
        net = (t1 - t2) % 360
        end = (start + t1 // 45 - t2 // 45) % 8
        need(POINTS[end] == POINTS[(start + net // 45) % 8], "two turns two ways")
        both_cw = (start + (t1 + t2) // 45) % 8
        other_way = (start - t1 // 45 + t2 // 45) % 8
        just_first = (start + t1 // 45) % 8
        q = ("%s stands %s facing %s. %s turns %d° clockwise and then %d° anticlockwise. Which direction is %s facing now?"
             % (name, where, POINTS[start], he.capitalize(), t1, t2, he))
        wrong = [
            (POINTS[both_cw], "This turns clockwise both times. The second turn is anticlockwise, so it turns back.", None),
            (POINTS[other_way], "This turns the first way anticlockwise and the second clockwise: the turns are swapped.", None),
            (POINTS[just_first], "This stops after the first turn. There is a second turn of %d° anticlockwise." % t2, None),
            (POINTS[(end + 4) % 8], "This faces the opposite way, 180° from the right direction.", None),
        ]
        retry_unless(len({w[0] for w in wrong[:3]} | {POINTS[end]}) == 4)
        hints = [
            "A clockwise turn and an anticlockwise turn partly cancel. Find what is left.",
            "%d° clockwise and %d° anticlockwise leave %d° clockwise. Each 45° is one compass step." % (t1, t2, t1 - t2) if t1 > t2 else
            "%d° anticlockwise and %d° clockwise leave %d° anticlockwise. Each 45° is one compass step." % (t2, t1, t2 - t1),
            "A similar one: facing North, 135° clockwise then 45° anticlockwise leaves 90° clockwise, so East.",
        ]
        if t1 > t2:
            steps_t = ["Net turn = %d − %d = %d° clockwise." % (t1, t2, t1 - t2),
                       "%d ÷ 45 = %d steps clockwise from %s." % (t1 - t2, (t1 - t2) // 45, POINTS[start]),
                       "So %s faces %s." % (he, POINTS[end])]
        elif t1 < t2:
            steps_t = ["Net turn = %d − %d = %d° anticlockwise." % (t2, t1, t2 - t1),
                       "%d ÷ 45 = %d steps anticlockwise from %s." % (t2 - t1, (t2 - t1) // 45, POINTS[start]),
                       "So %s faces %s." % (he, POINTS[end])]
        else:
            retry_unless(False)
        beats = [
            B("%s faces %s, turns %d degrees clockwise, then %d degrees anticlockwise. Which way does %s face now?" % (name, POINTS[start], t1, t2, he),
              W("q", "Facing %s: %d° clockwise, then %d° anticlockwise" % (POINTS[start], t1, t2), "given", True),
              W("q2", "Facing now = ?", label=True),
              FIG("f1", {"kind": "compass", "facing": POINT_ID[POINTS[start]],
                         "turns": [{"degrees": t1, "direction": "clockwise"}, {"degrees": t2, "direction": "anticlockwise"}]})),
            B("The second turn goes back the other way. So what is left of the turning?",
              ask=ASK(["%d − %d" % (max(t1, t2), min(t1, t2)), "%d + %d" % (t1, t2), "just %d" % t1], 0,
                      "Turning back undoes part of the first turn, so take one from the other.", rot=k)),
            B("%d minus %d is %d degrees, %s." % (max(t1, t2), min(t1, t2), abs(t1 - t2), "clockwise" if t1 > t2 else "anticlockwise"),
              W("s1", "%d − %d = %d" % (max(t1, t2), min(t1, t2), abs(t1 - t2)))),
            B("Each compass step is 45 degrees. %d divided by 45 is %d steps." % (abs(t1 - t2), abs(t1 - t2) // 45),
              W("s2", "%d ÷ 45 = %d" % (abs(t1 - t2), abs(t1 - t2) // 45))),
            B("%d steps %s from %s brings %s to %s." % (abs(t1 - t2) // 45, "clockwise" if t1 > t2 else "anticlockwise", POINTS[start], him, POINTS[end]),
              W("ans", "Facing %s" % POINTS[end], "answer", True), MARK("ans", POINTS[end])),
            B("Check by doing the turns one at a time: %d degrees clockwise from %s is %s, then %d degrees back is %s." %
              (t1, POINTS[start], POINTS[just_first], t2, POINTS[end])),
            B("So for two turns in opposite directions, take the smaller from the bigger and turn that much the bigger one's way."),
        ]
        note = "Yes! The turns leave %d° %s, which is %d steps from %s to %s." % (
            abs(t1 - t2), "clockwise" if t1 > t2 else "anticlockwise", abs(t1 - t2) // 45, POINTS[start], POINTS[end])
        return tpl, item(q=q, ans=POINTS[end], ans_note=note, wrong=wrong, hints=hints, steps=steps_t, lesson_beats=beats,
                         key=("turnB", start, t1, t2))
    # Hard: three turns, then the smallest turn back to face the start.
    tpl = "h"
    start = rng.randrange(8)
    t1 = rng.choice([90, 135, 180, 225])
    t2 = rng.choice([45, 90, 135, 180])
    t3 = rng.choice([45, 90, 135])
    net = (t1 - t2 + t3) % 360
    retry_unless(net not in (0, 180))
    back = min(net, 360 - net)
    way = "anticlockwise" if net < 180 else "clockwise"
    need((net + (back if way == "clockwise" else -back)) % 360 == 0, "turn back two ways")
    q = ("%s stands %s facing %s. %s turns %d° clockwise, then %d° anticlockwise, then %d° clockwise. What is the smallest angle %s must turn through to face %s again?"
         % (name, where, POINTS[start], he.capitalize(), t1, t2, t3, he, POINTS[start]))
    wrong = [
        (deg(360 - back), "This turns back the long way. The smallest turn is the short way round.", "360 − (%d − %d + %d)" % (t1, t2, t3)
         if net == t1 - t2 + t3 and net < 180 else "%d − %d + %d" % (t1, t2, t3) if net == t1 - t2 + t3 else "360 − %d" % back),
        (deg((t1 + t2 + t3) % 360 if (t1 + t2 + t3) % 360 <= 180 else 360 - (t1 + t2 + t3) % 360),
         "This adds all three turns as if they were all clockwise. The middle turn goes back the other way.",
         "%d + %d + %d" % (t1, t2, t3) if (t1 + t2 + t3) % 360 == t1 + t2 + t3 and t1 + t2 + t3 <= 180 else
         ("360 − (%d + %d + %d)" % (t1, t2, t3) if t1 + t2 + t3 < 360 else "%d + %d + %d − 360" % (t1, t2, t3))
         if (t1 + t2 + t3) % 360 != t1 + t2 + t3 or t1 + t2 + t3 > 180 else "%d + %d + %d" % (t1, t2, t3)),
        (deg(abs(t1 - t2)) if t1 != t2 else deg(t3 + 45), "This stops after two turns. The third turn of %d° clockwise counts too." % t3,
         ("%d − %d" % (t1, t2) if t1 > t2 else "%d − %d" % (t2, t1)) if t1 != t2 else "%d + 45" % t3),
        (deg(t3), "This only undoes the last turn. All three turns together decide where %s faces." % he, "%d" % t3),
    ]
    # Recheck the long second slip: keep only slips whose shown value equals its sum (strict mode checks too).
    hints = [
        "Treat clockwise as adding and anticlockwise as taking away, then see how far round %s has turned." % he,
        "%d − %d + %d gives the net clockwise turn. Then find the shorter way back." % (t1, t2, t3),
        "A similar one: 180° clockwise, 90° anticlockwise, 45° clockwise leaves 135° clockwise, so the smallest turn back is 135° anticlockwise.",
    ]
    steps_t = ["Net turn = %d − %d + %d = %d° clockwise." % (t1, t2, t3, t1 - t2 + t3)]
    if net != t1 - t2 + t3:
        steps_t.append("%d° is a full turn and %d° more, so %s is %d° round." % (t1 - t2 + t3, net, he, net))
    if net < 180:
        steps_t.append("The shorter way back is %d° anticlockwise." % back)
    else:
        steps_t.append("The shorter way back is 360 − %d = %d° clockwise." % (net, back))
    steps_t.append("So the smallest turn back is %d°." % back)
    beats = [
        B("%s faces %s and turns %d degrees clockwise, %d degrees anticlockwise, then %d degrees clockwise. What is the smallest turn back?" % (name, POINTS[start], t1, t2, t3),
          W("q", "Facing %s: %d° cw, %d° acw, %d° cw" % (POINTS[start], t1, t2, t3), "given", True),
          W("q2", "Smallest turn back = ?", label=True),
          FIG("f1", {"kind": "compass", "facing": POINT_ID[POINTS[start]],
                     "turns": [{"degrees": t1, "direction": "clockwise"}, {"degrees": t2, "direction": "anticlockwise"},
                               {"degrees": t3, "direction": "clockwise"}]})),
        B("Count clockwise turns as adding and anticlockwise turns as taking away. Which sum gives the total turn?",
          ask=ASK(["%d − %d + %d" % (t1, t2, t3), "%d + %d + %d" % (t1, t2, t3), "%d − %d − %d" % (t1, t2, t3)], 0,
                  "The middle turn is anticlockwise, so it takes away.", rot=k)),
        B("%d minus %d plus %d is %d degrees clockwise." % (t1, t2, t3, t1 - t2 + t3), W("s1", "%d − %d + %d = %d" % (t1, t2, t3, t1 - t2 + t3))),
    ]
    if net != t1 - t2 + t3:
        beats.append(B("That is more than a full turn, so %s is really %d degrees round." % (he, net),
                       W("s1b", "%d − 360 = %d" % (t1 - t2 + t3, net))))
    if net < 180:
        beats.append(B("%d degrees is less than half a turn, so the short way back is %d degrees anticlockwise." % (net, back),
                       W("ans", "Smallest turn = %s" % deg(back), "answer", True), MARK("ans", deg(back))))
    else:
        beats.append(B("%d degrees is more than half a turn, so it is shorter to keep going: 360 minus %d is %d." % (net, net, back),
                       W("s2", "360 − %d = %d" % (net, back)), W("ans", "Smallest turn = %s" % deg(back), "answer", True), MARK("ans", deg(back))))
    beats += [
        B("Check: going the other way instead would take 360 minus %d, which is %d. That is longer." % (back, 360 - back),
          W("c1", "360 − %d = %d" % (back, 360 - back))),
        B("So with many turns: add the clockwise ones, take away the anticlockwise ones, then look for the short way back."),
    ]
    note = "Yes! The net turn is %d° clockwise, so the short way back is %d°." % (t1 - t2 + t3, back)
    return tpl, item(q=q, ans=deg(back), ans_note=note, wrong=wrong, hints=hints, steps=steps_t, lesson_beats=beats,
                     key=("turnH", start, t1, t2, t3))


# ── 10. The angle a clock hand turns through ─────────────────────────────────

def t_hand(rng, k, hard):
    if not hard:
        tpl = "m"
        m = rng.choice([x for x in range(5, 60, 5) if x not in (15, 30, 45)] + [25, 35, 55])
        ans = 6 * m
        need(ans == F(360 * m, 60), "minute hand two ways")
        place = rng.choice(["a wall clock", "the clock on the town hall", "a kitchen clock"])
        q = "The minute hand of %s moves for %d minutes. Through how many degrees does it turn?" % (place, m)
        wrong = [
            (deg(F(m, 2)), "This is the hour hand, which turns only half a degree a minute.", "%d ÷ 2" % m),
            (deg(360 - ans), "This is the rest of the full turn, not the turn the hand makes.", "360 − 6 × %d" % m),
            (deg(5 * m), "This turns 5 degrees a minute. In 60 minutes the hand turns 360 degrees, which is 6 a minute.", "5 × %d" % m),
        ]
        if 30 * m < 360:
            wrong.insert(0, (deg(30 * m), "This turns 30 degrees a minute. 30 degrees is the gap between two numbers, which takes 5 minutes.", "30 × %d" % m))
        hints = [
            "In 60 minutes the minute hand makes one full turn of 360°.",
            "360 ÷ 60 gives the degrees for one minute. Then multiply by %d." % m,
            "A similar one: in 10 minutes the minute hand turns 10 × 6 = 60°.",
        ]
        steps = ["In 60 minutes the minute hand turns 360°, so 360 ÷ 60 = 6° a minute.",
                 "In %d minutes: %d × 6 = %d°." % (m, m, ans),
                 "So it turns %d°." % ans]
        beats = [
            B("The minute hand moves for %d minutes. How many degrees does it turn?" % m,
              W("q", "Minute hand, %d minutes" % m, "given", True), W("q2", "Turn = ?", label=True),
              FIG("f1", {"kind": "clock", "hour": 12, "minute": m, "showAngle": True}),
          W("l0", "Full turn 360°: minute hand 60 min, numbers 5 min apart", label=True)),
            B("In one hour, 60 minutes, how far does the minute hand turn?",
              ask=ASK(["360°", "180°", "30°"], 0, "In one hour the minute hand goes all the way round, a full turn.", rot=k)),
            B("So one minute is 360 divided by 60, which is 6 degrees.", W("s1", "360 ÷ 60 = 6")),
            B("%d minutes is %d times 6, which is %d degrees." % (m, m, ans), W("s2", "%d × 6 = %d" % (m, ans)),
              W("ans", "Turn = %s" % deg(ans), "answer", True), MARK("ans", deg(ans))),
            B("Check: every 5 minutes the hand passes one number, 30 degrees. %d minutes passes %d numbers, and %d times 30 is %d." % (m, m // 5, m // 5, ans),
              W("c1", "%d ÷ 5 = %d" % (m, m // 5)), W("c2", "%d × 30 = %d" % (m // 5, ans))),
            B("So the minute hand turns 6 degrees every minute, and the hour hand just half a degree."),
        ]
        note = "Yes! The minute hand turns 6° a minute, and %d × 6 = %d°." % (m, ans)
        return tpl, item(q=q, ans=deg(ans), ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("handM", m))
    # Hard: the hour hand, from one time to a later one.
    tpl = "h"
    h1 = rng.choice(range(1, 10))
    dh = rng.choice(range(1, 5))
    dm = rng.choice([10, 20, 30, 40, 50])
    mins = 60 * dh + dm
    ans = F(mins, 2)
    retry_unless((ans * 10).denominator == 1)
    need(ans == 30 * dh + F(dm, 2), "hour hand two ways")
    t1 = "%d:00" % h1
    h2 = h1 + dh
    suffix1 = "am"
    t2 = "%d:%02d" % (h2 if h2 <= 12 else h2 - 12, dm)
    retry_unless(h2 < 12)
    name, he, his, him = person(rng)
    q = ("%s starts homework at %s %s and finishes at %s %s. Through how many degrees does the hour hand of the clock turn in that time?"
         % (name, t1, "pm" if h1 < 12 else suffix1, t2, "pm"))
    wrong = [
        (deg(30 * dh), "This counts only the whole hours. In the %d extra minutes the hour hand moves on another half degree a minute." % dm, "30 × %d" % dh),
        (deg(30 * dh + dm), "This moves the hour hand 1 degree a minute. It moves half a degree a minute.", "30 × %d + %d" % (dh, dm)),
        (deg(30 * (dh + 1)), "This rounds up to the next whole hour. Only %d minutes of that hour have passed." % dm, "30 × (%d + 1)" % dh),
    ]
    hints = [
        "The hour hand turns 30° every hour, which is half a degree every minute.",
        "Find how long the homework took in hours and minutes, then turn each part into degrees.",
        "A similar one: from 2:00 to 4:20 is 2 hours 20 minutes, so the hour hand turns 60 + 10 = 70°.",
    ]
    steps = ["Time taken: from %s to %s is %d hour%s %d minutes." % (t1, t2, dh, "" if dh == 1 else "s", dm),
             "%d hour%s: 30 × %d = %d°." % (dh, "" if dh == 1 else "s", dh, 30 * dh),
             "%d minutes: %d ÷ 2 = %s°." % (dm, dm, n(F(dm, 2))),
             "Hour hand turns %d + %s = %s°." % (30 * dh, n(F(dm, 2)), n(ans))]
    beats = [
        B("%s works from %d o'clock to %d %02d. How far does the hour hand turn?" % (name, h1, h2, dm),
          W("q", "From %s to %s" % (t1, t2), "given", True), W("q2", "Turn of the hour hand = ?", label=True),
          FIG("f1", {"kind": "clock", "hour": h2, "minute": dm}),
          W("l0", "Full turn 360°: hour hand 12 h, so 30° an hour", label=True)),
        B("First the time taken. From %d o'clock to %d %02d is %d hour%s and %d minutes." % (h1, h2, dm, dh, "" if dh == 1 else "s", dm),
          W("s1", "%d − %d = %d" % (h2, h1, dh))),
        B("How far does the hour hand turn in one hour?",
          ask=ASK(["30°", "6°", "360°"], 0, "The hour hand goes round 12 numbers in 12 hours: 360 shared by 12 is 30 degrees an hour.", rot=k)),
        B("%d hour%s turn it %d times 30, which is %d degrees." % (dh, "" if dh == 1 else "s", dh, 30 * dh), W("s2", "30 × %d = %d" % (dh, 30 * dh))),
        B("In a minute it turns half a degree, so %d minutes turn it %d divided by 2, which is %s." % (dm, dm, n(F(dm, 2))),
          W("s3", "%d ÷ 2 = %s" % (dm, n(F(dm, 2))))),
        B("Altogether %d plus %s is %s degrees." % (30 * dh, n(F(dm, 2)), n(ans)),
          W("s4", "%d + %s = %s" % (30 * dh, n(F(dm, 2)), n(ans))), W("ans", "Turn = %s" % deg(ans), "answer", True), MARK("ans", deg(ans))),
        B("Check in minutes: %d hour%s %d minutes is %d minutes, and half a degree each is %s." % (dh, "" if dh == 1 else "s", dm, mins, n(ans)),
          W("c1", "60 × %d + %d = %d" % (dh, dm, mins)), W("c2", "%d ÷ 2 = %s" % (mins, n(ans)))),
        B("So the hour hand is slow: 30 degrees an hour, half a degree a minute. Do not mix it up with the minute hand."),
    ]
    note = "Yes! %d hour%s give %d° and %d minutes give %s°, so %s° in all." % (dh, "" if dh == 1 else "s", 30 * dh, dm, n(F(dm, 2)), n(ans))
    return tpl, item(q=q, ans=deg(ans), ans_note=note, wrong=wrong, hints=hints, steps=steps, lesson_beats=beats, key=("handH", h1, dh, dm))


def M(fn):
    return lambda rng, k: fn(rng, k, False)


def H(fn):
    return lambda rng, k: fn(rng, k, True)


# (type id, difficulty, how many, function)
TYPES = [
    ("line-with-letter", "Medium", 4, M(t_line)),
    ("point-with-letter", "Medium", 3, M(t_point)),
    ("crossing-lines", "Medium", 3, M(t_cross)),
    ("complement-supplement", "Medium", 4, M(t_compsupp)),
    ("parallel-lines", "Medium", 3, M(t_parallel)),
    ("times-as-big", "Medium", 4, M(t_ratio)),
    ("quadrilateral", "Medium", 3, M(t_quad)),
    ("clock-hands", "Medium", 3, M(t_clock)),
    ("turns-directions", "Medium", 2, M(t_turns)),
    ("hand-turn", "Medium", 1, M(t_hand)),
    ("line-with-letter", "Hard", 2, H(t_line)),
    ("point-with-letter", "Hard", 2, H(t_point)),
    ("crossing-lines", "Hard", 2, H(t_cross)),
    ("complement-supplement", "Hard", 2, H(t_compsupp)),
    ("parallel-lines", "Hard", 3, H(t_parallel)),
    ("times-as-big", "Hard", 2, H(t_ratio)),
    ("quadrilateral", "Hard", 3, H(t_quad)),
    ("clock-hands", "Hard", 2, H(t_clock)),
    ("turns-directions", "Hard", 1, H(t_turns)),
    ("hand-turn", "Hard", 1, H(t_hand)),
]

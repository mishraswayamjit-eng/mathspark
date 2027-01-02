"""Lesson skeletons shared by several templates: a missing part of a known total (angles on a
line, round a point, in a right angle, in a triangle or a quadrilateral), and equal parts that
share a total (ratios, "k times", "differ by"). Every line is computed here from the numbers the
template passes in; the teach checker (scripts/teach/validate.py) then verifies every line.
"""
from fractions import Fraction as F

from g4c_lib import (ANS, ASK, B, Bad, FIG, G, GROUP, MARK, NOTE, W, add_steps, ask_order, deg, fx, pick, sub_steps)

TOTAL_WORDS = {
    90: ("a right angle", "a square corner, a right angle"),
    180: ("a straight line", "a half turn"),
    360: ("a full turn", "all the way round a point"),
}


def sum_lines(values, first_id):
    """Add several known values: lines with ids first_id + 'a', 'b', ...; returns (ops, total)."""
    ops = []
    total = F(values[0])
    n = 0
    for v in values[1:]:
        for line in add_steps(total, v):
            ops.append(W("%s%d" % (first_id, n), line))
            n += 1
        total += F(v)
    return ops, total


def missing_lesson(key, given, fig, total, known, what, rule_label, total_choices, total_if_not,
                   answer_label, final_fig, trap, sum_up, intro, equation=False):
    """A lesson for 'total minus what we know'.

    given         the question line (words, given pen)
    fig           the figure before answering (unknown marked '?')
    known         the known values, in order
    what          'the third angle', 'the fourth angle', 'the other part' ...
    rule_label    the fact as a label line, e.g. 'Angles on a straight line = 180°'
    total_choices (right, [others]) for the first ask: what the total is
    answer_label  e.g. 'Third angle = 65°'
    equation      also write the fact as an equation in x ("110 + 85 + 60 + x = 360") and end on
                  "x = ..." (the lesson then needs check {variable: x, value: answer})
    """
    known = [F(k) for k in known]
    s = sum(known)
    x = F(total) - s
    if x <= 0:
        raise Bad("nothing left")
    right, others = total_choices
    ch, ai = ask_order(key + "t", right, others)
    beats = [
        B(intro, G("l1", given), FIG("f1", fig)),
        B("What do these angles make together?", ask=ASK(ch, ai, total_if_not)),
        B("So all of them together make %s. First we add the ones we know." % fx(total),
          W("l2", rule_label, label=True), MARK("l2", deg(total), "box")),
    ]
    if equation:
        eq = " + ".join(fx(k) for k in known) + " + x = " + fx(total)
        beats.append(B("Call the missing angle x. Then all of them together make %s." % fx(total), W("e", eq), MARK("e", "x")))
    if len(known) > 1:
        ops, s2 = sum_lines(known, "s")
        assert s2 == s
        beats.append(B("Add the angles we know, in easy steps. Together they make %s." % fx(s), *ops))
        ch2, ai2 = ask_order(key + "u", "No, take it away from %s" % fx(total), ["Yes, the answer is %s" % deg(s)])
        beats.append(B("We have %s. Is that our answer?" % fx(s), ask=ASK(
            ch2, ai2, "%s is the angles we were given, added together. We still need the part that is missing from the %s." % (fx(s), fx(total)))))
    sub = sub_steps(total, s)
    beats.append(B("%s is what is left of the %s. %s minus %s is %s." % (what[0].upper() + what[1:], fx(total), fx(total), fx(s), fx(x)),
                   *[W("d%d" % i, line) for i, line in enumerate(sub)]))
    if equation:
        beats.append(B("So x is %s." % fx(x), W("x", "x = %s" % fx(x)), MARK("x", "x = %s" % fx(x))))
    beats.append(B("So %s is %s degrees." % (what, fx(x)), ANS("a", answer_label), MARK("a", deg(x)), FIG("f2", final_fig)))
    check_line = " + ".join(fx(k) for k in known) + " + " + fx(x) + " = " + fx(total)
    beats.append(B("Check by adding them all. They make %s, just as they should." % fx(total), W("c", check_line)))
    beats.append(B(trap))
    beats.append(B(sum_up))
    return beats, x


def parts_lesson(key, given, fig, total, parts, want, want_word, rule_label, answer_label, final_fig, intro, sum_up,
                 parts_label=None):
    """Equal parts share a total: add the parts, one part = total ÷ parts, then multiply.

    parts   the ratio numbers, e.g. [2, 3, 4]
    want    the index of the wanted share
    """
    parts = [int(p) for p in parts]
    n = sum(parts)
    one = F(total, n)
    ans = one * parts[want]
    label = parts_label or ", ".join("%d part%s" % (p, "" if p == 1 else "s") for p in parts)
    ch, ai = ask_order(key + "p", "%d parts" % n, ["%d parts" % len(parts), "%d parts" % (n + 1 if n + 1 != len(parts) else n + 2)])
    beats = [
        B(intro, G("l1", given), FIG("f1", fig), W("l4", rule_label, label=True)),
        B("Think of equal parts: %s." % label.replace(",", ",", 9), W("l2", label, label=True)),
        B("How many equal parts are there altogether?", ask=ASK(ch, ai, "Count every part of every share: add the ratio numbers together.")),
        B("%s. So there are %d equal parts in all." % (" plus ".join(str(p) for p in parts) + " makes " + str(n), n),
          W("l3", " + ".join(str(p) for p in parts) + " = " + str(n))),
        B("All %d parts together make %s degrees." % (n, fx(total))),
    ]
    ch2, ai2 = ask_order(key + "q", "%s ÷ %d" % (fx(total), n), ["%s × %d" % (fx(total), n), "%s − %d" % (fx(total), n)])
    beats.append(B("So how big is 1 part?", ask=ASK(ch2, ai2, "Sharing equally means dividing: %s shared among %d equal parts." % (fx(total), n))))
    beats.append(B("%s divided by %d is %s. So 1 part is %s degrees." % (fx(total), n, fx(one), fx(one)),
                   W("l5", "%s ÷ %d = %s" % (fx(total), n, fx(one)))))
    if parts[want] == 1:
        beats.append(B("The %s has just 1 part, so it is %s degrees." % (want_word, fx(one)),
                       W("l6", "1 × %s = %s" % (fx(one), fx(ans)))))
    else:
        beats.append(B("Careful: %s is only 1 part. The %s has %d parts. %d times %s is %s." % (fx(one), want_word, parts[want], parts[want], fx(one), fx(ans)),
                       W("l6", "%d × %s = %s" % (parts[want], fx(one), fx(ans)))))
    beats.append(B("So the %s is %s degrees." % (want_word, fx(ans)), ANS("a", answer_label), MARK("a", deg(ans))))
    shares = [one * p for p in parts]
    beats.append(B("Check: the shares make %s together. It works." % fx(total),
                   W("c", " + ".join(fx(v) for v in shares) + " = " + fx(total)), FIG("f2", final_fig)))
    beats.append(B(sum_up))
    return beats, ans


def flow_parts_lesson(key, given, fig, total, coefs, intro, answer_label, final_fig, sum_up, what="x"):
    """Angles written as x, 3x, 5x ... that make a known total: solve for x (the answer)."""
    coefs = [int(c) for c in coefs]
    n = sum(coefs)
    x = F(total, n)
    terms = ["x" if c == 1 else "%dx" % c for c in coefs]
    eq = " + ".join(terms) + " = " + fx(total)
    ch, ai = ask_order(key + "t", deg(total), [deg(v) for v in (90, 180, 360) if v != total][:2])
    ch2, ai2 = ask_order(key + "n", "%d lots of x" % n, ["%d lots of x" % len(coefs), "%d lots of x" % (n - 1 if n - 1 != len(coefs) else n + 1)])
    beats = [
        B(intro, G("l1", given), FIG("f1", fig)),
        B("What do all these angles make together?", ask=ASK(ch, ai, "Look at the picture. Angles on a straight line make 180 degrees, and angles all the way round a point make 360.")),
        B("They make %s. So we can write one equation." % fx(total), W("l2", eq)),
        B("How many lots of x are there altogether?", ask=ASK(ch2, ai2, "A plain x is 1 lot. Add the numbers in front of every x.")),
        B("%s makes %d. So %d x equals %s." % (" plus ".join(str(c) for c in coefs), n, n, fx(total)),
          GROUP("l2", [{"text": t, "nth": terms[:i].count(t) + 1} if terms.count(t) > 1 else t for i, t in enumerate(terms)][:4], "%dx" % n),
          W("l3", "%dx = %s" % (n, fx(total)))),
        B("Divide both sides by %d. %s divided by %d is %s." % (n, fx(total), n, fx(x)),
          {"op": "divide", "line": "l3", "by": str(n)}, W("l4", "%s ÷ %d = %s" % (fx(total), n, fx(x)))),
        B("So x is %s." % fx(x), W("l5", "x = %s" % fx(x)), MARK("l5", "x = %s" % fx(x))),
        B("So %s is %s degrees." % (what, fx(x)), ANS("a", answer_label), MARK("a", deg(x))),
        B("Check: the angles are %s. Together they make %s." % (", ".join(fx(c * x) for c in coefs), fx(total)),
          W("c", " + ".join(fx(c * x) for c in coefs) + " = " + fx(total)), FIG("f2", final_fig)),
        B(sum_up),
    ]
    return beats, x

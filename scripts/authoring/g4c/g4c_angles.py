"""Grade 4 Angles (gr4_angles): new questions, modelled on the types the Grade 4 papers ask
(complement and supplement, angles on a line and round a point, crossing lines, "k times" and
ratio puzzles, clock hands). Each template computes its answer two ways (see g4c_lib.item).
"""
from fractions import Fraction as F

from g4c_kit import flow_parts_lesson, missing_lesson, parts_lesson
from g4c_lib import (ANS, ASK, B, Bad, FIG, G, MARK, NOTE, STRIKE, W, ask_order, check_it, check_sum, deg, fx, generate,
                     from_text, item, pick, slip, sub_steps, add_steps)

NODE = "gr4_angles"


def whole_or_half(r, lo, hi, half):
    v = F(r.randint(lo, hi))
    if half:
        v += F(1, 2)
    return v


def off10(x, avoid):
    """A nearby number (10 or 20 away): its note must be a "Check it" sum for that number."""
    for c in (x + 10, x - 10, x + 20, x - 20):
        if c > 0 and c not in avoid:
            return c
    raise Bad("slip")


def partner_check(v, total, k, v_is_big):
    """A nearby number v for 'one angle is k times the other, together total': put v back."""
    rest = total - v
    if v_is_big:
        return check_it(deg(v), "Check it: %d − %s = %s, and %d × %s = %s, not %s." % (total, fx(v), fx(rest), k, fx(rest), fx(k * rest), fx(v)))
    return check_it(deg(v), "Check it: %d − %s = %s, and %d × %s = %s, not %s." % (total, fx(v), fx(rest), k, fx(v), fx(k * v), fx(rest)))


def parts_made(total, n, p):
    """The arithmetic for p of n equal parts of total: "180 ÷ 5" or "180 ÷ 5 × 3"."""
    return "%s ÷ %d" % (fx(total), n) if p == 1 else "%s ÷ %d × %d" % (fx(total), n, p)


# ── 1. Three (or four) angles on a straight line ─────────────────────────────

LINE_STORIES = [
    "Two rays start from a point O on a straight line AB and make three angles side by side. Two of the angles are {a} and {b}. What is the third angle?",
    "A straight railway track is crossed at one point by two straight paths, making three angles side by side on one side of the track. Two of these angles are {a} and {b}. What is the third angle?",
    "Riya folds a paper strip twice from one point on its straight edge, so that three angles sit side by side along the edge. Two of them measure {a} and {b}. How big is the third angle?",
]


def line_third(r, i):
    hard = i % 7 in (5, 6)
    easy = i % 7 == 0
    if hard:
        a = whole_or_half(r, 25, 60, True)
        b = whole_or_half(r, 30, 70, True)
        c = whole_or_half(r, 20, 50, False)
        known = [a, b, c]
        text = ("Four angles lie side by side on a straight line. Three of them are {a}, {b} and {c}. What is the fourth angle?"
                .format(a=deg(a), b=deg(b), c=deg(c)))
        what, label = "the fourth angle", "Fourth angle"
    else:
        if easy:
            a, b = F(r.randint(3, 8) * 10), F(r.randint(3, 8) * 10)
        else:
            a, b = F(r.randint(21, 79)), F(r.randint(21, 79))
        known = [a, b]
        text = pick(("line", i), LINE_STORIES).format(a=deg(a), b=deg(b))
        what, label = "the third angle", "Third angle"
    s = sum(known)
    x = 180 - s
    if x < 15 or x > 150 or x in known:
        raise Bad("shape")
    check = next(F(v, 2) for v in range(1, 361) if s + F(v, 2) == 180)
    add = " + ".join(fx(k) for k in known)
    slips = [slip(add, "That is only the angles we know, added together: {sum}. Take that away from 180 to find %s." % what, deg),
             slip("360 − %s" % fx(s), "That uses 360, the total all the way round a point: {sum}. On a straight line the total is 180°.", deg),
             check_sum(deg, off10(x, {s, 360 - s}), [s], 180, "Take %s away from 180 again." % fx(s))]
    given = "On a straight line: " + ", ".join(deg(k) for k in known) + " and ?"
    parts = [{"label": deg(k), "size": float(k)} for k in known] + [{"label": "?"}]
    final = {"kind": "angles", "layout": "onLine", "parts": [{"label": deg(k), "size": float(k)} for k in known] + [{"label": deg(x), "size": float(x)}],
             "highlight": ["p%d" % len(known)]}
    beats, got = missing_lesson(
        "line%d" % i, given, {"kind": "angles", "layout": "onLine", "parts": parts}, 180, known, what,
        "Angles on a straight line = 180°", ("180°", ["360°", "90°"]),
        "Angles side by side on a straight line make a half turn together. A half turn is 180 degrees. 360 is for angles all the way round a point.",
        "%s = %s" % (label, deg(x)), final,
        "The trap is to stop after adding. What we add up is only what we know; the missing angle is what is left.",
        "So for angles on a line: add what you know, then take it away from 180.",
        "These angles sit side by side on a straight line. We want %s." % what)
    assert got == x
    add = " + ".join(fx(k) for k in known)
    ex = [F(50), F(70)]
    return item("line_third", "Easy" if easy else ("Hard" if hard else "Medium"), text, deg(x), x, check,
                "Yes! %s + %s = 180." % (add, fx(x)), slips,
                ["Angles that lie side by side on a straight line add up to a straight angle. Remember how many degrees that is.",
                 "A straight angle is 180°. Add the angles you know, then see what is left.",
                 "A similar one: angles of 50° and 70° on a straight line make 120° together, so the third angle is 180° − 120° = 60°."],
                [("Angles on a straight line add up to 180°.", None),
                 ("Add the angles you know.", "%s = %s" % (add, fx(s))),
                 ("Take this away from 180°.", "180 − %s = %s" % (fx(s), fx(x))),
                 ("%s is %s." % (what[0].upper() + what[1:], deg(x)), None)],
                beats, board="geometry")


# ── 2. Angles round a point ──────────────────────────────────────────────────

POINT_STORIES = [
    "Four angles meet at a point and fill the whole turn around it. Three of them are {a}, {b} and {c}. What is the fourth angle?",
    "The spokes of a toy wheel make four angles around its centre. Three of the angles are {a}, {b} and {c}. What is the fourth angle?",
    "Three straight paths start from a fountain in a park and make three angles around it. Two of the angles are {a} and {b}. What is the third angle?",
]


def point_missing(r, i):
    hard = i % 6 in (4, 5)
    three = pick(("pt", i), [0, 1, 2]) == 2
    if three:
        a, b = F(r.randint(95, 160)), F(r.randint(80, 150))
        known = [a, b]
        what, label = "the third angle", "Third angle"
        text = POINT_STORIES[2].format(a=deg(a), b=deg(b))
    else:
        if hard:
            a, b, c = whole_or_half(r, 60, 110, True), whole_or_half(r, 50, 100, True), F(r.randint(40, 90))
        else:
            a, b, c = F(r.randint(60, 120)), F(r.randint(50, 110)), F(r.randint(40, 100))
        known = [a, b, c]
        what, label = "the fourth angle", "Fourth angle"
        text = pick(("pts", i), POINT_STORIES[:2]).format(a=deg(a), b=deg(b), c=deg(c))
    s = sum(known)
    x = 360 - s
    if x < 30 or x > 200 or x in known:
        raise Bad("shape")
    check = next(F(v, 2) for v in range(1, 721) if s + F(v, 2) == 360)
    add = " + ".join(fx(k) for k in known)
    if abs(180 - s) in (0, x):
        s180 = check_sum(deg, x + 20, [s], 360, "Take %s away from 360 again." % fx(s))
    elif s > 180:
        s180 = slip("%s − 180" % fx(s), "That takes away 180, the angle on a straight line: {sum}. All the way round a point is 360°, so take %s away from 360." % fx(s), deg)
    else:
        s180 = slip("180 − %s" % fx(s), "That uses 180, the angle on a straight line: {sum}. All the way round a point is 360°.", deg)
    slips = [slip(add, "That is only the angles we know, added together: {sum}. Take it away from 360 to find %s." % what, deg),
             s180,
             check_sum(deg, off10(x, {s, abs(180 - s), x + 20}), [s], 360, "Take %s away from 360 again." % fx(s))]
    given = "Angles round a point: " + ", ".join(deg(k) for k in known) + " and ?"
    parts = [{"label": deg(k), "size": float(k)} for k in known] + [{"label": "?"}]
    final = {"kind": "angles", "layout": "aroundPoint", "parts": [{"label": deg(k), "size": float(k)} for k in known] + [{"label": deg(x), "size": float(x)}],
             "highlight": ["p%d" % len(known)]}
    beats, got = missing_lesson(
        "pt%d" % i, given, {"kind": "angles", "layout": "aroundPoint", "parts": parts}, 360, known, what,
        "Full turn = 360°", ("360°", ["180°", "90°"]),
        "All the way round a point is a full turn, and a full turn is 360 degrees. 180 is only half way round, a straight line.",
        "%s = %s" % (label, deg(x)), final,
        "Look at the picture before you start. Angles round a point make 360. Angles on a straight line make 180.",
        "So for angles round a point: add what you know, then take it away from 360.",
        "These angles go all the way round one point, with no gaps. We want %s." % what, equation=True)
    assert got == x
    add = " + ".join(fx(k) for k in known)
    return item("point_missing", "Hard" if hard else "Medium", text, deg(x), x, check,
                "Yes! %s + %s = 360." % (add, fx(x)), slips,
                ["The angles go all the way round the point. How many degrees make a full turn?",
                 "A full turn is 360°. Add the angles you know and take the total away from 360°.",
                 "A similar one: angles of 100°, 90° and 80° round a point make 270°, so the last angle is 360° − 270° = 90°."],
                [("Angles round a point add up to 360°.", None),
                 ("Add the angles you know.", "%s = %s" % (add, fx(s))),
                 ("Take this away from 360°.", "360 − %s = %s" % (fx(s), fx(x))),
                 ("%s is %s." % (what[0].upper() + what[1:], deg(x)), None)],
                beats, board="flow", lesson_check={"variable": "x", "value": fx(x)})


# ── 3. Two parts of a right angle ────────────────────────────────────────────

RIGHT_STORIES = [
    "The corner of a square tile is a right angle. A straight line drawn from the corner splits it into two angles. One of them is {a}. What is the other?",
    "A ray is drawn inside a right angle, splitting it into two angles. One of the two angles is {a}. What is the other angle?",
    "The hands of a toy robot make a right angle. Its arm splits this right angle into two parts, and one part is {a}. How big is the other part?",
]


def right_parts(r, i):
    easy = i % 6 in (0, 1)
    a = F(r.randint(2, 8) * 10) if easy else F(r.randint(11, 79))
    if a % 10 == 0 and not easy:
        raise Bad("round")
    x = 90 - a
    if x == a:
        raise Bad("same")
    check = next(F(v) for v in range(1, 91) if a + v == 90)
    text = pick(("rt", i), RIGHT_STORIES).format(a=deg(a))
    slips = [slip("180 − %s" % fx(a), "That uses 180: {sum}. The two parts make a right angle, which is 90°.", deg),
             from_text(deg(a), "%s is the angle we were given. The other part is what is left of the 90°." % deg(a)),
             check_sum(deg, off10(x, {180 - a, a}), [a], 90, "Take %s away from 90 again." % fx(a))]
    given = "Right angle split into %s and ?" % deg(a)
    fig = {"kind": "angles", "layout": "inRightAngle", "parts": [{"label": deg(a), "size": float(a)}, {"label": "?"}]}
    final = {"kind": "angles", "layout": "inRightAngle", "parts": [{"label": deg(a), "size": float(a)}, {"label": deg(x), "size": float(x)}], "highlight": ["p1"]}
    beats, got = missing_lesson(
        "rt%d" % i, given, fig, 90, [a], "the other part", "Right angle = 90°", ("90°", ["180°", "360°"]),
        "A right angle is a square corner, a quarter turn. That is 90 degrees. 180 is for a straight line.",
        "Other part = %s" % deg(x), final,
        "The slip to avoid is using 180. A square corner is only 90 degrees.",
        "So for the parts of a right angle: take the part you know away from 90.",
        "A right angle is split into two parts. We know one of them, %s degrees." % fx(a))
    assert got == x
    return item("right_parts", "Easy" if easy else "Medium", text, deg(x), x, check,
                "Yes! %s + %s = 90." % (fx(a), fx(x)), slips,
                ["A right angle is a square corner. How many degrees is it?",
                 "The two parts make 90°. Take the part you know away from 90°.",
                 "A similar one: a right angle split into 35° and another part. The other part is 90° − 35° = 55°."],
                [("The two parts make a right angle, which is 90°.", None),
                 ("Take away the part we know.", "90 − %s = %s" % (fx(a), fx(x))),
                 ("The other part is %s." % deg(x), None)],
                beats, board="geometry")


# ── 4. Complement and supplement: sum, difference, chains ────────────────────

def comp_supp(r, i):
    mode = ["sum", "sum", "sum", "diff", "chain_sc", "chain_cs", "sum3"][i % 7]
    a = F(r.randint(12, 78))
    if mode == "sum" and i % 2 == 1:
        a += F(1, 2)
    comp, supp = 90 - a, 180 - a
    key = "cs%d" % i
    if mode == "sum":
        x = comp + supp
        check = 270 - 2 * a
        text = "An angle measures %s. What is the sum of its complement and its supplement?" % deg(a)
        v = x + 10 if x + 10 != comp + supp + a else x - 10
        slips = [slip("180 − %s" % fx(a), "That is only the supplement: {sum}. Add the complement, 90 − %s = %s, to it." % (fx(a), fx(comp)), deg),
                 slip("%s + %s + %s" % (fx(comp), fx(supp), fx(a)), "That also adds the angle itself: {sum}. The question wants only its two partners.", deg),
                 check_it(deg(v), "Check it: %s − %s = %s, but the complement is 90 − %s = %s." % (fx(v), fx(supp), fx(v - supp), fx(a), fx(comp)))]
        diff = "Medium"
        given = "Angle %s. Complement + supplement = ?" % deg(a)
        beats = [
            B("The angle measures %s degrees. We find its complement and its supplement, then add them." % fx(a), G("l1", given),
              FIG("f1", {"kind": "angles", "layout": "single", "parts": [{"label": deg(a), "size": float(a)}]})),
        ]
        ch, ai = ask_order(key, "90°", ["180°", "360°"])
        beats.append(B("First the complement. Complementary angles fit together into a square corner. How much do they make together?",
                       ask=ASK(ch, ai, "A square corner is a right angle, a quarter turn. That is 90 degrees.")))
        beats.append(B("So the complement is 90 minus %s, which is %s." % (fx(a), fx(comp)), W("l2", "90 − %s = %s" % (fx(a), fx(comp))),
                       NOTE("l2", "= %s" % fx(comp), "complement")))
        ch, ai = ask_order(key + "b", "180 − %s" % fx(a), ["90 − %s" % fx(a), "180 + %s" % fx(a)])
        beats.append(B("Now the supplement. Supplementary angles sit together on a straight line. Which sum gives it?",
                       ask=ASK(ch, ai, "The two angles on a straight line make 180 together. So take the angle away from 180.")))
        beats.append(B("180 minus %s is %s." % (fx(a), fx(supp)), W("l3", "180 − %s = %s" % (fx(a), fx(supp))), NOTE("l3", "= %s" % fx(supp), "supplement")))
        beats.append(B("Careful now. We add the two partners, not the angle itself.", MARK("l2", "= %s" % fx(comp)), MARK("l3", "= %s" % fx(supp))))
        beats.append(B("%s plus %s is %s." % (fx(comp), fx(supp), fx(x)), W("l4", "%s + %s = %s" % (fx(comp), fx(supp), fx(x)))))
        beats.append(B("So the sum is %s degrees." % fx(x), ANS("a", "Sum = %s" % deg(x)), MARK("a", deg(x))))
        beats.append(B("C for complementary, C for corner: 90. S for supplementary, S for straight line: 180. Find both partners, then add."))
        steps = [("The complement is 90° minus the angle.", "90 − %s = %s" % (fx(a), fx(comp))),
                 ("The supplement is 180° minus the angle.", "180 − %s = %s" % (fx(a), fx(supp))),
                 ("Add the two.", "%s + %s = %s" % (fx(comp), fx(supp), fx(x)))]
        hints = ["Find the complement first, then the supplement, then add them.",
                 "Complementary angles add up to 90°. Supplementary angles add up to 180°.",
                 "A similar one: for 40°, the complement is 50° and the supplement is 140°, so the sum is 190°."]
        board = "geometry"
    elif mode == "diff":
        x = supp - comp
        check = F(90)
        text = "An angle measures %s. By how many degrees is its supplement bigger than its complement?" % deg(a)
        slips = [slip("180 − %s" % fx(a), "That is the supplement itself: {sum}. Take the complement, 90 − %s = %s, away from it." % (fx(a), fx(comp)), deg),
                 slip("90 − %s" % fx(a), "That is the complement: {sum}. The question asks how much bigger the supplement is.", deg),
                 slip("%s + %s" % (fx(a), fx(supp)), "That is the angle and its supplement together: {sum}. The question asks for the difference between the supplement and the complement.", deg)]
        diff = "Hard"
        given = "Angle %s. Supplement − complement = ?" % deg(a)
        beats = [B("The angle measures %s degrees. We compare its supplement with its complement." % fx(a), G("l1", given),
                   FIG("f1", {"kind": "angles", "layout": "single", "parts": [{"label": deg(a), "size": float(a)}]}))]
        beats.append(B("The complement makes 90 with the angle. 90 minus %s is %s." % (fx(a), fx(comp)), W("l2", "90 − %s = %s" % (fx(a), fx(comp)))))
        ch, ai = ask_order(key, "180 − %s = %s" % (fx(a), fx(supp)), ["90 + %s = %s" % (fx(a), fx(90 + a)), "%s × 2 = %s" % (fx(comp), fx(2 * comp))])
        beats.append(B("The supplement makes 180 with the angle. Which line gives the supplement?",
                       ask=ASK(ch, ai, "Supplementary angles sit on a straight line, and a straight line is 180 degrees. So take the angle away from 180.")))
        beats.append(B("180 minus %s is %s." % (fx(a), fx(supp)), W("l3", "180 − %s = %s" % (fx(a), fx(supp)))))
        beats.append(B("How much bigger is %s than %s? Take one from the other." % (fx(supp), fx(comp)), W("l4", "%s − %s = 90" % (fx(supp), fx(comp)))))
        beats.append(B("The supplement is 90 degrees bigger.", ANS("a", "90° bigger"), MARK("a", "90°")))
        beats.append(B("Here is the secret. The straight line is 180 and the square corner is 90. They differ by 90, so the partners always differ by 90.",
                       W("l5", "180 − 90 = 90")))
        beats.append(B("So the supplement is always 90 degrees more than the complement, whatever the angle."))
        steps = [("The complement is 90° minus the angle.", "90 − %s = %s" % (fx(a), fx(comp))),
                 ("The supplement is 180° minus the angle.", "180 − %s = %s" % (fx(a), fx(supp))),
                 ("Take the complement from the supplement.", "%s − %s = 90" % (fx(supp), fx(comp))),
                 ("The supplement is always 90° more, because 180 − 90 = 90.", None)]
        hints = ["Work out the supplement and the complement, then subtract.",
                 "The supplement is 180° minus the angle; the complement is 90° minus the angle.",
                 "A similar one: for 30°, the supplement is 150° and the complement is 60°. 150 − 60 = 90."]
        board = None
    elif mode in ("chain_sc", "chain_cs"):
        if mode == "chain_sc":
            s_given = supp
            x = comp
            check = s_given - 90
            text = "The supplement of an angle is %s. What is the complement of the same angle?" % deg(s_given)
            given = "Supplement = %s. Complement = ?" % deg(s_given)
            slips = [slip("180 − %s" % fx(s_given), "That is the angle itself: {sum}. Its complement is 90° minus it.", deg),
                     slip("%s + 90" % fx(a), "That adds 90 to the angle: {sum}. The complement is 90 minus the angle.", deg),
                     check_sum(deg, s_given - 90 + 10, [a], 90, "First find the angle: 180 − %s = %s." % (fx(s_given), fx(a)))]
            first_line = "180 − %s = %s" % (fx(s_given), fx(a))
            second_line = "90 − %s = %s" % (fx(a), fx(x))
            first_say = "The angle and its supplement make 180. So the angle is 180 minus %s, which is %s." % (fx(s_given), fx(a))
            second_say = "Now the complement: 90 minus %s is %s." % (fx(a), fx(x))
            fig = {"kind": "angles", "layout": "onLine", "parts": [{"label": "?"}, {"label": deg(s_given), "size": float(s_given)}]}
            steps = [("An angle and its supplement make 180°.", first_line), ("An angle and its complement make 90°.", second_line),
                     ("The complement is %s." % deg(x), None)]
        else:
            c_given = comp
            x = supp
            check = c_given + 90
            text = "The complement of an angle is %s. What is the supplement of the same angle?" % deg(c_given)
            given = "Complement = %s. Supplement = ?" % deg(c_given)
            slips = [slip("90 − %s" % fx(c_given), "That is the angle itself: {sum}. Its supplement is 180° minus it.", deg),
                     slip("180 − %s" % fx(c_given), "That takes the complement from 180: {sum}. First find the angle: 90 − %s = %s." % (fx(c_given), fx(a)), deg),
                     check_sum(deg, x + 10, [a], 180, "First find the angle: 90 − %s = %s." % (fx(c_given), fx(a)))]
            first_line = "90 − %s = %s" % (fx(c_given), fx(a))
            second_line = "180 − %s = %s" % (fx(a), fx(x))
            first_say = "The angle and its complement make 90. So the angle is 90 minus %s, which is %s." % (fx(c_given), fx(a))
            second_say = "Now the supplement: 180 minus %s is %s." % (fx(a), fx(x))
            fig = {"kind": "angles", "layout": "inRightAngle", "parts": [{"label": "?"}, {"label": deg(c_given), "size": float(c_given)}]}
            steps = [("An angle and its complement make 90°.", first_line), ("An angle and its supplement make 180°.", second_line),
                     ("The supplement is %s." % deg(x), None)]
        if len({o for o, _ in slips} | {deg(x)}) != 4:
            raise Bad("dup")
        diff = "Medium" if i % 2 == 0 else "Hard"
        beats = [B("We know one partner of a hidden angle. First we find the angle itself.", G("l1", given), FIG("f1", fig))]
        ch, ai = ask_order(key, "the angle itself", ["the answer", "nothing yet"])
        beats.append(B("What should we find first?", ask=ASK(ch, ai, "Both partners belong to the same hidden angle. So find that angle first, then its other partner.")))
        beats.append(B(first_say, W("l2", first_line), NOTE("l2", "= %s" % fx(a), "the angle")))
        beats.append(B(second_say, W("l3", second_line)))
        word = "complement" if mode == "chain_sc" else "supplement"
        beats.append(B("So the %s is %s degrees." % (word, fx(x)), ANS("a", "%s = %s" % (word.capitalize(), deg(x))), MARK("a", deg(x))))
        beats.append(B("Check: %s and %s make 180, and %s and %s make 90." % (fx(a), fx(supp), fx(a), fx(comp)),
                       W("c1", "%s + %s = 180" % (fx(a), fx(supp))), W("c2", "%s + %s = 90" % (fx(a), fx(comp)))))
        beats.append(B("Notice: the supplement is always 90 more than the complement."))
        beats.append(B("So from one partner, find the angle first. Then find the other partner."))
        hints = ["Find the angle itself first.",
                 "An angle and its supplement make 180°; an angle and its complement make 90°.",
                 "A similar one: the supplement is 130°, so the angle is 50°, and its complement is 40°."]
        board = "geometry"
    else:  # sum3: angle + complement + supplement
        x = a + comp + supp
        check = 270 - a
        text = "An angle measures %s. What do the angle, its complement and its supplement add up to?" % deg(a)
        given = "Angle %s. Angle + complement + supplement = ?" % deg(a)
        slips = [slip("%s + %s" % (fx(comp), fx(supp)), "That leaves out the angle itself: {sum}. The question adds all three.", deg),
                 slip("90 + 180", "That adds 90 and 180: {sum}. It forgets to take the angle away from both. Take it away once: 270 − %s = %s." % (fx(a), fx(x)), deg),
                 check_it(deg(x + 10), "Check it: %s − %s = %s, but the two partners make %s + %s = %s." % (fx(x + 10), fx(a), fx(x + 10 - a), fx(comp), fx(supp), fx(comp + supp)))]
        diff = "Hard"
        beats = [B("The angle is %s degrees. We add the angle, its complement and its supplement." % fx(a), G("l1", given),
                   FIG("f1", {"kind": "angles", "layout": "single", "parts": [{"label": deg(a), "size": float(a)}]}))]
        ch, ai = ask_order(key, "90 − %s" % fx(a), ["180 − %s" % fx(a), "%s + 90" % fx(a)])
        beats.append(B("Which line gives the complement?", ask=ASK(ch, ai, "Complementary angles make a right angle, 90 degrees, together.")))
        beats.append(B("The complement is %s, and the supplement is %s." % (fx(comp), fx(supp)),
                       W("l2", "90 − %s = %s" % (fx(a), fx(comp))), W("l3", "180 − %s = %s" % (fx(a), fx(supp)))))
        beats.append(B("Now add all three: %s, %s and %s." % (fx(a), fx(comp), fx(supp)),
                       W("l4", "%s + %s = 90" % (fx(a), fx(comp))), W("l5", "90 + %s = %s" % (fx(supp), fx(x)))))
        beats.append(B("So the three add up to %s degrees." % fx(x), ANS("a", "Total = %s" % deg(x)), MARK("a", deg(x))))
        beats.append(B("A quicker way: the angle and its complement always make 90. Then add the supplement."))
        beats.append(B("The trap is 270. That adds 90 and 180 but forgets to take the angle away from both.", W("t", "90 + 180 = 270")))
        beats.append(B("So find each partner first, then add all the angles the question names."))
        steps = [("The complement is 90° minus the angle.", "90 − %s = %s" % (fx(a), fx(comp))),
                 ("The supplement is 180° minus the angle.", "180 − %s = %s" % (fx(a), fx(supp))),
                 ("The angle and its complement make 90°.", "%s + %s = 90" % (fx(a), fx(comp))),
                 ("Add the supplement.", "90 + %s = %s" % (fx(supp), fx(x)))]
        hints = ["Find the complement and the supplement first.",
                 "The angle and its complement together always make 90°.",
                 "A similar one: for 40°, the complement is 50° and the supplement is 140°. 40 + 50 + 140 = 230."]
        board = None
    if len({o for o, _ in slips} | {deg(x)}) != 4:
        raise Bad("dup")
    return item("comp_supp_" + mode.split("_")[0], diff, text, deg(x), x, check,
                "Yes! That is %s." % deg(x), slips, hints, steps, beats, board=board)


# ── 5. Crossing lines ────────────────────────────────────────────────────────

def crossing(r, i):
    mode = ["opp", "adj", "opp", "adj", "times", "times"][i % 6]
    key = "cr%d" % i
    if mode in ("opp", "adj"):
        a = F(r.randint(25, 155))
        if a == 90:
            raise Bad("right")
        story = pick(key, ["Two straight roads cross each other at a crossing. One of the four angles at the crossing is {a}.",
                           "Two straight sticks are tied so that they cross each other. One of the angles between them is {a}."]).format(a=deg(a))
        if mode == "opp":
            x = a
            check = 180 - (180 - a)
            text = story + " What is the angle straight opposite to it?"
            given = "Lines cross: one angle is %s. Opposite = ?" % deg(a)
            slips = [slip("180 − %s" % fx(a), "That is the angle next to it, on the same straight line: {sum}. The angle straight opposite is equal to %s." % deg(a), deg),
                     slip("360 − %s" % fx(a), "That takes the angle from 360: {sum}. Opposite angles at a crossing are equal.", deg),
                     slip(("90 − %s" if a < 90 else "%s − 90") % fx(a), "That uses 90: {sum}. The lines are not said to be at right angles; opposite angles are simply equal.", deg)]
            diff = "Easy"
            parts = [{"label": deg(a), "size": float(a)}, {"label": "p"}, {"label": "?"}, {"label": "q"}]
            beats = [B("Two lines cross, and one angle is %s degrees. We want the angle straight across." % fx(a), G("l1", given),
                       FIG("f1", {"kind": "angles", "layout": "crossing", "parts": parts}))]
            ch, ai = ask_order(key, "180°", ["90°", "360°"])
            beats.append(B("Look at the angle next door, called p. It shares a straight line with ours. What do they make together?",
                           ask=ASK(ch, ai, "Two angles side by side on a straight line make a half turn, 180 degrees.")))
            beats.append(B("So p is 180 minus %s, which is %s." % (fx(a), fx(180 - a)), W("l2", "180 − %s = %s" % (fx(a), fx(180 - a)))))
            beats.append(B("Our mystery angle shares the other line with p. So it is 180 minus %s." % fx(180 - a),
                           W("l3", "180 − %s = %s" % (fx(180 - a), fx(a)))))
            beats.append(B("That is the very angle we started with. Angles straight across a crossing are always equal.",
                           W("l4", "Vertically opposite angles are equal", label=True)))
            beats.append(B("So the opposite angle is %s degrees." % fx(a), ANS("a", "Opposite angle = %s" % deg(a)), MARK("a", deg(a))))
            beats.append(B("%s is the neighbour on the line, not the angle across." % fx(180 - a)))
            beats.append(B("Next time there is nothing to work out: the opposite angle is equal."))
            steps = [("The angle next to it makes 180° with it.", "180 − %s = %s" % (fx(a), fx(180 - a))),
                     ("The opposite angle makes 180° with that one.", "180 − %s = %s" % (fx(180 - a), fx(a))),
                     ("Vertically opposite angles are equal: %s." % deg(a), None)]
            hints = ["Angles straight opposite each other at a crossing have a special rule.",
                     "Vertically opposite angles are equal.",
                     "A similar one: two lines cross and one angle is 50°. The angle opposite is also 50°."]
        else:
            x = 180 - a
            check = next(F(v) for v in range(1, 180) if a + v == 180)
            text = story + " What is the angle next to it, on the same straight line?"
            given = "Lines cross: one angle is %s. Angle next to it = ?" % deg(a)
            slips = [from_text(deg(a), "%s is the angle straight opposite, not the one next to it." % deg(a)),
                     slip("360 − %s" % fx(a), "That uses 360: {sum}. Two angles next to each other on a straight line make 180°.", deg),
                     check_sum(deg, off10(x, {a, 360 - a}), [a], 180, "Take %s away from 180 again." % fx(a))]
            diff = "Medium"
            fig = {"kind": "angles", "layout": "onLine", "parts": [{"label": deg(a), "size": float(a)}, {"label": "?"}]}
            final = {"kind": "angles", "layout": "onLine", "parts": [{"label": deg(a), "size": float(a)}, {"label": deg(x), "size": float(x)}], "highlight": ["p1"]}
            beats, got = missing_lesson(
                key, given, fig, 180, [a], "the angle next to it", "Angles on a straight line = 180°", ("180°", ["90°", "360°"]),
                "The two angles sit side by side on one of the straight lines. Together they make a half turn, 180 degrees.",
                "Angle next to it = %s" % deg(x), final,
                "Do not mix up the two neighbours. The angle straight opposite is equal; the angle next to it makes 180 with it.",
                "So for the angle next door at a crossing: take the angle away from 180.",
                "Two lines cross. We know one angle, %s degrees, and want its neighbour on the same line." % fx(a))
            assert got == x
            steps = [("Angles next to each other on a straight line make 180°.", None),
                     ("Take the angle away from 180°.", "180 − %s = %s" % (fx(a), fx(x))),
                     ("The angle next to it is %s." % deg(x), None)]
            hints = ["The two angles lie side by side on one straight line.",
                     "Angles on a straight line add up to 180°.",
                     "A similar one: one angle is 70°, so the angle next to it is 180° − 70° = 110°."]
        board = "geometry"
    else:
        k = r.choice([2, 3, 4, 5, 8])
        small = F(180, k + 1)
        if not small.denominator == 1:
            raise Bad("frac")
        big = k * small
        x = big
        check = 180 - small
        text = ("Two straight lines cross each other. One of the angles formed is %d times the angle next to it. What is the bigger of these two angles?" % k)
        given = "Lines cross. One angle = %d × its neighbour. Bigger = ?" % k
        assert F(180, k) * (k - 1) not in (small, big)
        slips = [slip("180 ÷ %d" % (k + 1), "That is the smaller angle, 1 part: {sum}. The bigger angle has %d parts." % k, deg),
                 slip("360 ÷ %d × %d" % (k + 1, k), "That shares 360 instead of 180: {sum}. The two angles next to each other lie on one straight line, so they make 180°.", deg),
                 slip("180 ÷ %d × %d" % (k, k - 1), "That shares 180 into %d parts and takes %d of them: {sum}. The small angle is 1 part and the big one is %d, so there are %d parts." % (k, k - 1, k, k + 1), deg)]
        diff = "Hard"
        parts_fig = {"kind": "angles", "layout": "onLine", "parts": [{"label": "small"}, {"label": "%d times as big" % k}]}
        final = {"kind": "angles", "layout": "onLine", "parts": [{"label": deg(small), "size": float(small)}, {"label": deg(big), "size": float(big)}]}
        beats, got = parts_lesson(key, given, parts_fig, 180, [1, k], 1, "bigger angle",
                                  "The two angles on a line = 180°", "Bigger angle = %s" % deg(big), final,
                                  "The two angles sit next to each other on one straight line, so together they make 180 degrees.",
                                  "So for angles next to each other: add the parts, share 180, then take the parts you need.",
                                  parts_label="small angle: 1 part, big angle: %d parts" % k)
        assert got == big
        steps = [("The two angles are next to each other on a straight line, so they add up to 180°.", None),
                 ("The small angle is 1 part and the big one is %d parts: %d parts in all." % (k, k + 1), "1 + %d = %d" % (k, k + 1)),
                 ("One part is 180° shared among them.", "180 ÷ %d = %s" % (k + 1, fx(small))),
                 ("The bigger angle is %d parts." % k, "%d × %s = %s" % (k, fx(small), fx(big)))]
        hints = ["The two angles lie side by side on one straight line. What do they add up to?",
                 "Think of the small angle as 1 part. Then the big one is %d parts. Share 180° among all the parts." % k,
                 "A similar one: one angle is 2 times the other. 3 parts make 180°, so 1 part is 60° and the bigger angle is 120°."]
        board = "geometry"
    if len({o for o, _ in slips} | {deg(x)}) != 4:
        raise Bad("dup")
    return item("crossing_" + mode, diff, text, deg(x), x, check, "Yes! That is %s." % deg(x), slips, hints, steps, beats, board=board)


# ── 6. An angle that is k times (or a fraction of) its partner ───────────────

def times_partner(r, i):
    mode = ["supp_frac", "comp_times", "supp_times", "supp_frac", "comp_times", "supp_times", "comp_frac"][i % 7]
    key = "tp%d" % i
    total = 180 if mode.startswith("supp") else 90
    partner = "supplement" if total == 180 else "complement"
    k = r.choice([2, 3, 4, 5, 8, 9] if total == 180 else [2, 4, 5, 9])
    x = F(total, k + 1)          # the angle (1 part) when it is 1/k of its partner
    if x.denominator != 1:
        raise Bad("frac")
    if mode.endswith("frac"):
        ans = x
        text = "An angle is 1/%d of its %s. What is the angle?" % (k, partner)
        given = "Angle = 1/%d of its %s. Angle = ?" % (k, partner)
        want, want_word, parts = 0, "angle", [1, k]
        label = "angle: 1 part, %s: %d parts" % (partner, k)
        other = 270 - total
        slips = [slip(parts_made(total, k + 1, k), "That is the %s, the %d parts: {sum}. The angle is the 1 part." % (partner, k), deg),
                 slip("%d ÷ %d" % (total, k), "That divides %d by %d: {sum}. The angle and its %s make %d + 1 = %d parts." % (total, k, partner, k, k + 1), deg)
                 if F(total, k).denominator == 1 else partner_check(x + 10, total, k, False),
                 slip("%d ÷ %d" % (other, k + 1), "That uses %d, the total for a %s: {sum}. A %s makes %d° with the angle." % (
                     other, "complement" if other == 90 else "supplement", partner, total), deg)
                 if F(other, k + 1).denominator == 1 and F(other, k + 1) not in (x, k * x) else partner_check(x + 20, total, k, False)]
        diff = "Hard"
    else:
        ans = k * x
        text = "An angle is %d times its %s. What is the angle?" % (k, partner)
        given = "Angle = %d × its %s. Angle = ?" % (k, partner)
        want, want_word, parts = 1, "angle", [1, k]
        label = "%s: 1 part, angle: %d parts" % (partner, k)
        other = 270 - total
        wk = F(total, k) * (k - 1)
        wo = F(other, k + 1) * k
        slips = [slip("%d ÷ %d" % (total, k + 1), "That is the %s, the 1 part: {sum}. The angle is %d times as big." % (partner, k), deg),
                 slip(parts_made(total, k, k - 1), "That shares %d into %d parts, as if the angle were %d part%s and its %s 1: {sum}. The angle is %d parts and its %s is 1 more part: %d parts." % (
                     total, k, k - 1, "" if k == 2 else "s", partner, k, partner, k + 1), deg)
                 if wk.denominator == 1 and wk not in (x, ans) else partner_check(ans - 10, total, k, True),
                 slip(parts_made(other, k + 1, k), "That uses %d, the total for a %s: {sum}. An angle and its %s make %d°." % (
                     other, "complement" if other == 90 else "supplement", partner, total), deg)
                 if wo.denominator == 1 and wo < 180 and wo not in (x, ans) else partner_check(ans + 10, total, k, True)]
        diff = "Medium" if total == 90 or k <= 3 else "Hard"
    check = next(F(v) for v in range(1, total) if (v * k + v == total if mode.endswith("frac") else v + F(v, k) == total))
    if len({o for o, _ in slips} | {deg(ans)}) != 4:
        raise Bad("dup")
    layout = "onLine" if total == 180 else "inRightAngle"
    fig = {"kind": "angles", "layout": layout, "parts": [{"label": "small"}, {"label": "%d times as big" % k}]}
    final = {"kind": "angles", "layout": layout, "parts": [{"label": deg(x), "size": float(x)}, {"label": deg(k * x), "size": float(k * x)}]}
    beats, got = parts_lesson(key, given, fig, total, parts, want, want_word,
                              "Angle + %s = %d°" % (partner, total), "Angle = %s" % deg(ans), final,
                              "An angle and its %s make %d degrees together. One of them is %d times the other." % (partner, total, k),
                              "So: call the smaller one 1 part, add the parts, share the total, then take the parts you need.",
                              parts_label=label)
    assert got == ans
    steps = [("An angle and its %s add up to %d°." % (partner, total), None),
             ("One is 1 part and the other is %d parts: %d parts in all." % (k, k + 1), "1 + %d = %d" % (k, k + 1)),
             ("One part is %d° shared among them." % total, "%d ÷ %d = %s" % (total, k + 1, fx(x))),
             ("The angle is %s." % deg(ans), "%d × %s = %s" % (parts[want], fx(x), fx(ans)))]
    hints = ["An angle and its %s add up to %d°." % (partner, total),
             "Call the smaller angle 1 part. The other is %d parts. How many parts make %d°?" % (k, total),
             "A similar one: an angle is 2 times its supplement. 3 parts make 180°, so 1 part is 60° and the angle is 120°."]
    return item("times_partner", diff, text, deg(ans), ans, check, "Yes! %s and %s make %d°." % (deg(x), deg(k * x), total),
                slips, hints, steps, beats, board="geometry")


# ── 7. Two partners that differ by a number of degrees ───────────────────────

def differ_by(r, i):
    total = 180 if i % 3 != 2 else 90
    partner = "supplementary" if total == 180 else "complementary"
    d = F(r.randint(2, 14) * (4 if total == 180 else 2))
    big = (total + d) / 2
    small = (total - d) / 2
    if big.denominator != 1 or small <= 0 or big >= total:
        raise Bad("shape")
    ask_big = i % 2 == 0
    ans = big if ask_big else small
    check = next(F(v) for v in range(1, total) if v + (v + d if not ask_big else v - d) == total)
    word = "larger" if ask_big else "smaller"
    text = "Two angles are %s. One of them is %s more than the other. What is the %s angle?" % (partner, deg(d), word)
    given = "Two %s angles differ by %s. %s = ?" % (partner, deg(d), word.capitalize())
    other = small if ask_big else big
    slips = [slip("(%d %s %s) ÷ 2" % (total, "−" if ask_big else "+", fx(d)), "That is the %s angle: {sum}. The question asks for the %s one." % ("smaller" if ask_big else "larger", word), deg),
             slip("%d ÷ 2" % total, "That is half of %d: {sum}. That would make the two angles equal, but they differ by %s." % (total, deg(d)), deg),
             slip("%d − %s" % (total, fx(d)), "That takes %s from %d: {sum}. That is two smaller angles together; halve it to get the smaller angle." % (deg(d), total), deg)]
    if len({o for o, _ in slips} | {deg(ans)}) != 4:
        raise Bad("dup")
    key = "db%d" % i
    layout = "onLine" if total == 180 else "inRightAngle"
    # x is the angle asked for, so the equation ends on the answer.
    other_expr = "x − %s" % fx(d) if ask_big else "x + %s" % fx(d)
    eq1 = "x + %s = %d" % (other_expr, total)
    eq2 = "2x %s %s = %d" % ("−" if ask_big else "+", fx(d), total)
    rhs = total + d if ask_big else total - d
    eq3 = "2x = %s" % fx(rhs)
    beats = [B("Two angles make %d degrees together, and one is %s degrees more than the other. We want the %s one." % (total, fx(d), word),
               G("l1", given), FIG("f1", {"kind": "angles", "layout": layout, "parts": [{"label": "x"}, {"label": other_expr.replace(" ", "")}]}),
               W("l0", "The two angles together = %d°" % total, label=True))]
    beats.append(B("Call the %s angle x. Then the other one is %s." % (word, other_expr.replace("−", "minus").replace("+", "plus")),
                   W("l2", "%s angle = x, other angle = %s" % (word.capitalize(), other_expr), label=True)))
    beats.append(B("Together they make %d. So x, plus the other angle, equals %d." % (total, total), W("e1", eq1)))
    ch, ai = ask_order(key, eq2, ["x %s %s = %d" % ("−" if ask_big else "+", fx(d), total), "2x = %d" % total])
    beats.append(B("Two x's make 2 x. Which line comes next?", ask=ASK(ch, ai, "x and x make 2 x, and the %s stays with them." % fx(d))))
    beats.append(B("2 x, %s %s, equals %d." % ("minus" if ask_big else "plus", fx(d), total), W("e2", eq2)))
    beats.append(B("%s %s on both sides: 2 x equals %s." % ("Add" if ask_big else "Take away", fx(d), fx(rhs)),
                   {"op": "both", "line": "e2", "text": ("+ " if ask_big else "− ") + fx(d)}, W("e3", eq3)))
    beats.append(B("Half of %s is %s. So x is %s." % (fx(rhs), fx(ans), fx(ans)), {"op": "divide", "line": "e3", "by": "2"}, W("e4", "x = %s" % fx(ans))))
    beats.append(B("So the %s angle is %s degrees." % (word, fx(ans)), ANS("a", "%s angle = %s" % (word.capitalize(), deg(ans))), MARK("a", deg(ans))))
    beats.append(B("Check: %s and %s make %d, and they differ by %s." % (fx(small), fx(big), total, fx(d)),
                   W("c1", "%s + %s = %d" % (fx(small), fx(big), total)), W("c2", "%s − %s = %s" % (fx(big), fx(small), fx(d)))))
    beats.append(B("The trap is halving %d straight away. That makes the two angles equal, and they are not." % total))
    steps = [("The two angles add up to %d°. Call the %s angle x; the other is %s." % (total, word, other_expr), eq1),
             ("Two x's make 2x.", eq2),
             ("%s %s on both sides." % ("Add" if ask_big else "Take away", deg(d)), eq3),
             ("Halve it.", "x = %s" % fx(ans))]
    hints = ["%s angles add up to %d°." % (partner.capitalize(), total),
             "Take the difference away from %d°. What is left is two equal angles." % total,
             "A similar one: two supplementary angles differ by 40°. 180 − 40 = 140, half is 70, so the angles are 70° and 110°."]
    return item("differ_by", "Hard" if total == 180 else "Medium", text, deg(ans), ans, check, "Yes! %s + %s = %d and they differ by %s." % (
        fx(small), fx(big), total, fx(d)), slips, hints, steps, beats, board="flow", lesson_check={"variable": "x", "value": fx(ans)})


# ── 8. Angles in a ratio (on a line, round a point, partners) ────────────────

def ratio_angles(r, i):
    mode = ["line3", "point", "supp2", "comp2", "line3", "point", "supp2"][i % 7]
    key = "ra%d" % i
    if mode in ("line3", "point"):
        total = 180 if mode == "line3" else 360
        parts = [1] + sorted(r.sample([2, 3, 4, 5, 6, 7], 2))
        n = sum(parts)
        one = F(total, n)
        if one.denominator != 1:
            raise Bad("frac")
        ratio = " : ".join(str(p) for p in parts)
        where = "lie side by side on a straight line" if mode == "line3" else "fill the whole turn round a point"
        text = "Three angles %s and are in the ratio %s. What is the smallest of the three angles?" % (where, ratio)
        given = "Three angles %s, ratio %s. Smallest = ?" % ("on a line" if mode == "line3" else "round a point", ratio)
        ans = one
        other_total = 360 if total == 180 else 180
        wrong_total = F(other_total, n)
        def one_check(v):
            return check_it(deg(v), "Check it: if 1 part is %s, the %d parts make %s × %d = %s, not %d." % (fx(v), n, fx(v), n, fx(v * n), total))
        slips = [slip(parts_made(total, n, parts[-1]), "That is the largest angle, %d parts: {sum}. The smallest angle is 1 part." % parts[-1], deg),
                 slip("%d ÷ %d" % (other_total, n), "That shares %d instead of %d: {sum}. These angles make %d° together." % (other_total, total, total), deg)
                 if wrong_total.denominator == 1 else one_check(ans + 10),
                 slip("%d ÷ 3" % total, "That shares %d into 3 equal angles: {sum}. The angles are not equal: they are in the ratio %s." % (total, ratio), deg)
                 if F(total, 3) != one * parts[-1] else one_check(ans + 20)]
        layout = "onLine" if mode == "line3" else "aroundPoint"
        coefs = parts
        labels = ["x°" if c == 1 else "%dx°" % c for c in coefs]
        fig = {"kind": "angles", "layout": layout, "parts": [{"label": l} for l in labels]}
        final = {"kind": "angles", "layout": layout, "parts": [{"label": deg(one * p), "size": float(one * p)} for p in parts]}
        beats, got = flow_parts_lesson(key, given, fig, total, coefs,
                                       "The three angles are in the ratio %s. Call the smallest angle x: then the others are %s." % (
                                           ratio.replace(" : ", " to "), " and ".join("%d x" % c for c in coefs[1:])),
                                       "Smallest angle = %s" % deg(ans), final,
                                       "So with a ratio: call 1 part x, write the angles as x, 2 x and so on, and make them add up to the total.",
                                       what="the smallest angle")
        assert got == ans
        steps = [("The angles add up to %d°. Call the smallest angle x; the others are %s." % (total, " and ".join("%dx" % c for c in coefs[1:])),
                  " + ".join("x" if c == 1 else "%dx" % c for c in coefs) + " = %d" % total),
                 ("Add the x's.", "%dx = %d" % (n, total)),
                 ("Divide by %d." % n, "x = %s" % fx(one)),
                 ("The smallest angle is %s." % deg(one), None)]
        board, lcheck = "flow", {"variable": "x", "value": fx(ans)}
        diff = "Hard"
    else:
        total = 180 if mode == "supp2" else 90
        k = r.choice([2, 3, 4, 5, 8] if total == 180 else [2, 4, 5])
        parts = [1, k] if i % 2 == 0 else [k, 1]
        n = k + 1
        one = F(total, n)
        if one.denominator != 1:
            raise Bad("frac")
        ratio = " : ".join(str(p) for p in parts)
        where = "supplementary" if total == 180 else "complementary"
        want_big = i % 3 != 1
        word = "larger" if want_big else "smaller"
        want = parts.index(k if want_big else 1)
        ans = one * parts[want]
        text = "Two %s angles are in the ratio %s. What is the %s angle?" % (where, ratio, word)
        given = "Two %s angles, ratio %s. %s = ?" % (where, ratio, word.capitalize())
        other_total = 180 if total == 90 else 90
        wt = F(other_total, n) * parts[want]
        slips = [slip(parts_made(total, n, parts[1 - want]), "That is the %s angle: {sum}. The question asks for the %s one." % ("smaller" if want_big else "larger", word), deg),
                 slip(parts_made(other_total, n, parts[want]), "That shares %d instead of %d: {sum}. %s angles make %d° together." % (other_total, total, where.capitalize(), total), deg)
                 if wt.denominator == 1 and wt != one * parts[1 - want] else partner_check(ans + 10, total, k, want_big),
                 slip("%d ÷ 2" % total, "That shares %d equally: {sum}. The angles are in the ratio %s, so they are not equal." % (total, ratio), deg)]
        layout = "onLine" if total == 180 else "inRightAngle"
        fig = {"kind": "angles", "layout": layout, "parts": [{"label": "small" if p == 1 else "%d times as big" % p} for p in parts]}
        final = {"kind": "angles", "layout": layout, "parts": [{"label": deg(one * p), "size": float(one * p)} for p in parts]}
        beats, got = parts_lesson(key, given, fig, total, parts, want, word + " angle",
                                  "Both angles together = %d°" % total, "%s angle = %s" % (word.capitalize(), deg(ans)), final,
                                  "%s angles make %d degrees together. Here they are in the ratio %s." % (where.capitalize(), total, ratio.replace(" : ", " to ")),
                                  "So with a ratio: add the parts, share the total to get 1 part, then multiply by the parts you need.")
        assert got == ans
        steps = [("The angles add up to %d°." % total, None),
                 ("Add the parts of the ratio.", "%s = %d" % (" + ".join(str(p) for p in parts), n)),
                 ("One part is %d° shared among them." % total, "%d ÷ %d = %s" % (total, n, fx(one))),
                 ("The %s angle has %d part%s." % (word, parts[want], "" if parts[want] == 1 else "s"), "%d × %s = %s" % (parts[want], fx(one), fx(ans)))]
        board, lcheck = "geometry", None
        diff = "Medium"
    if len({o for o, _ in slips} | {deg(ans)}) != 4:
        raise Bad("dup")
    check = total * F(parts[0] if ans == one * parts[0] and (mode in ("line3", "point") or parts[0] == parts[want]) else parts[want], sum(parts))
    if mode in ("line3", "point"):
        check = F(total, sum(parts))
    hints = ["First decide what the angles add up to: 90°, 180° or 360°.",
             "Add the numbers of the ratio to find how many equal parts there are.",
             "A similar one: angles on a line in the ratio 1 : 2 : 3. That is 6 parts, so 1 part is 30° and the largest angle is 90°."]
    return item("ratio_angles", diff, text, deg(ans), ans, check,
                "Yes! The angles are %s." % ", ".join(deg(one * p) for p in parts), slips, hints, steps, beats, board=board, lesson_check=lcheck)


# ── 9. Which pair is supplementary / complementary ───────────────────────────

def which_pair(r, i):
    comp = i % 2 == 1
    total = 90 if comp else 180
    half = i % 5 in (2, 4)
    a = whole_or_half(r, 15 if comp else 35, 70 if comp else 140, half)
    right = (a, total - a)
    wrongs = []
    used = {right}
    for _ in range(20):
        b = whole_or_half(r, 15 if comp else 35, 70 if comp else 140, half)
        p = (b, total - b + r.choice([F(-2), F(2), F(-1), F(1), F(10), F(-10)]))
        if p[0] <= 0 or p[1] <= 0 or p in used or p[0] + p[1] == total:
            continue
        used.add(p)
        wrongs.append(p)
        if len(wrongs) == 3:
            break
    if len(wrongs) < 3:
        raise Bad("pairs")
    fmt = lambda p: "%s and %s" % (deg(p[0]), deg(p[1]))
    word = "complementary" if comp else "supplementary"
    text = [
        "Which of these pairs of angles is %s?",
        "Ravi says he has drawn two %s angles. Which of these pairs could they be?",
        "Two angles are %s. Which of these could the two angles be?",
        "Which pair of angles given below is %s?",
        "Sana cuts a paper angle into two pieces, and the two pieces are %s. Which of these pairs could their sizes be?",
    ][i % 5] % word
    x = right[0] + right[1]
    check = F(total)
    slips = [(fmt(p), "%s + %s = %s, not %d°." % (fx(p[0]), fx(p[1]), fx(p[0] + p[1]), total)) for p in wrongs]
    byfmt = {fmt(p): p for p in [right] + wrongs}
    key = "wp%d" % i

    def lesson(options):
        pairs = [byfmt[o] for o in options]
        listing = ["%s: %s, %s" % ("ABCD"[j], deg(p[0]), deg(p[1])) for j, p in enumerate(pairs)]
        beats = [B("Four pairs of angles. One of them is a %s pair, and we are going to find it." % word,
                   G("q", "Which pair is %s?" % word),
                   W("p1", "   ".join(listing[:2]), label=True), W("p2", "   ".join(listing[2:]), label=True))]
        ch, ai = ask_order(key, "%d°" % total, ["%d°" % (270 - total), "360°"])
        beats.append(B("What must a %s pair add up to?" % word,
                       ask=ASK(ch, ai, "Complementary angles make a right angle, 90 degrees. Supplementary angles make a straight line, 180 degrees.")))
        beats.append(B("So we add each pair and look for exactly %d." % total, W("r", "%s: the two angles add up to %d°" % (word.capitalize(), total), label=True),
                       MARK("r", "%d°" % total, "box")))
        fit = options.index(fmt(right))
        for j, p in enumerate(pairs):
            s = p[0] + p[1]
            line = "%s + %s = %s" % (fx(p[0]), fx(p[1]), fx(s))
            where = "p1" if j < 2 else "p2"
            if j == fit:
                beats.append(B("Pair %s: %s plus %s is %s, exactly." % ("ABCD"[j], fx(p[0]), fx(p[1]), fx(s)), W("s%d" % j, line),
                               MARK(where, listing[j])))
            else:
                beats.append(B("Pair %s: %s plus %s is %s. That is not %d, so %s is out." % ("ABCD"[j], fx(p[0]), fx(p[1]), fx(s), total, "ABCD"[j]),
                               W("s%d" % j, line), STRIKE(where, listing[j])))
        beats.append(B("So the %s pair is %s." % (word, fmt(right).replace("°", " degrees")), ANS("a", fmt(right)), MARK("a", fmt(right))))
        beats.append(B("Close is not enough: a total one or two away from %d does not count. Add each pair, and pick the one that makes %d exactly." % (total, total)))
        return beats

    steps = [("A %s pair adds up to %d°." % (word, total), None)] + \
            [("Add %s and %s." % (deg(p[0]), deg(p[1])), "%s + %s = %s" % (fx(p[0]), fx(p[1]), fx(p[0] + p[1]))) for p in sorted([right] + wrongs)] + \
            [("Only %s makes %d°." % (fmt(right), total), None)]
    hints = ["%s angles add up to %d°." % (word.capitalize(), total),
             "Add the two angles in each pair.",
             "A similar one: 65° and 25° add up to 90°, so they are complementary; 65° and 115° make 180°, so they are supplementary."]
    if len({fmt(p) for p in [right] + wrongs}) != 4:
        raise Bad("dup")
    it = item("which_pair", ["Easy", "Medium", "Hard", "Medium", "Hard"][i % 5], text, fmt(right), x, check,
              "Yes! %s + %s = %d." % (fx(right[0]), fx(right[1]), total), slips, hints, steps, lesson, board="geometry")
    it["key_max"] = 2   # the pairs board shows at most three pairs: keep the key in A-C
    return it


# ── 10. Clock hands ──────────────────────────────────────────────────────────

def clock_angle(r, i):
    h = r.randint(1, 11)
    m = r.choice([10, 20, 30, 40, 50, 15, 45, 25, 35, 18, 24, 36, 42])
    # Route 1: the formula |30h − 11m/2|, folded to the smaller angle.
    d = abs(30 * h - F(11 * m, 2))
    x = d if d <= 180 else 360 - d
    # Route 2: each hand's position from 12, in degrees.
    hour_pos = (h % 12) * 30 + F(m, 2)
    min_pos = 6 * m
    gap = abs(hour_pos - min_pos)
    check = min(gap, 360 - gap)
    if x in (0, 180) or x.denominator != 1 and x.denominator != 2:
        raise Bad("easy")
    t = "%d:%02d" % (h, m)
    text = pick(("clk", i), ["What is the smaller angle between the hour hand and the minute hand of a clock at %s?",
                             "Meena looks at the wall clock at %s. What is the smaller angle between its hour hand and its minute hand?"]) % t
    naive = abs(30 * h - 6 * m)
    naive_made = "%d − %d" % (max(30 * h, 6 * m), min(30 * h, 6 * m))
    if naive > 180:
        naive_made = "360 − (%s)" % naive_made
    naive = min(naive, 360 - naive)

    def hands_check(v):
        """Put v back: from one hand, v degrees does not reach the other."""
        lo, hi = min(hour_pos, min_pos), max(hour_pos, min_pos)
        where = ("the minute hand is at %d × 6 = %s and the hour hand at %d × 30 + %d ÷ 2 = %s" % (m, fx(min_pos), h, m, fx(hour_pos)))
        if gap <= 180:
            return check_it(deg(v), "Check it: %s, and %s + %s = %s, not %s." % (where, fx(lo), fx(v), fx(lo + v), fx(hi)))
        return check_it(deg(v), "Check it: %s, and %s + %s = %s, not 360 + %s = %s." % (where, fx(hi), fx(v), fx(hi + v), fx(lo), fx(360 + lo)))
    slips = [slip(naive_made, "That keeps the hour hand on the %d, at %d × 30 = %d, with the minute hand at %d × 6 = %d: {sum}. But in %d minutes the hour hand also moves %s past the %d." % (
                 h, h, 30 * h, m, 6 * m, m, deg(F(m, 2)), h), deg) if naive != x else hands_check(x + 15),
             slip("360 − %s" % fx(x), "That is the bigger angle, the long way round: {sum}. The question asks for the smaller one.", deg),
             hands_check(x + 5 if x + 5 not in (naive, 360 - x) else x + 10)]
    if len({o for o, _ in slips} | {deg(x)}) != 4:
        raise Bad("dup")
    key = "ck%d" % i
    beats = [B("At %d %02d we want the smaller angle between the two hands." % (h, m), G("l1", "Angle between the hands at %s = ?" % t),
               FIG("f1", {"kind": "clock", "hour": h, "minute": m, "showAngle": True}))]
    beats.append(B("We measure each hand from 12. The minute hand goes round 360 degrees in 60 minutes, so 6 degrees each minute.",
                   W("l0", "Measure each hand from 12", label=True), W("l2", "360 ÷ 60 = 6")))
    beats.append(B("In %d minutes the minute hand turns %d times 6, which is %s degrees." % (m, m, fx(min_pos)), W("l3", "%d × 6 = %s" % (m, fx(min_pos)))))
    ch, ai = ask_order(key, "It moves too", ["It stays on the %d" % h])
    beats.append(B("Now the hour hand. Does it stay exactly on the %d while the minutes pass?" % h,
                   ask=ASK(ch, ai, "The hour hand creeps forward all the time. Half way through the hour it is half way to the next number.")))
    beats.append(B("It moves 30 degrees in an hour, so half a degree each minute. It is at %d times 30, plus %d halves." % (h, m),
                   W("l4", "%d × 30 = %d" % (h, 30 * h)), W("l5", "%d ÷ 2 = %s" % (m, fx(F(m, 2)))), W("l6", "%d + %s = %s" % (30 * h, fx(F(m, 2)), fx(hour_pos)))))
    big, small = max(hour_pos, min_pos), min(hour_pos, min_pos)
    beats.append(B("The gap between the hands is %s minus %s, which is %s." % (fx(big), fx(small), fx(gap)), W("l7", "%s − %s = %s" % (fx(big), fx(small), fx(gap)))))
    if gap > 180:
        beats.append(B("That is the long way round. The smaller angle is 360 minus %s." % fx(gap), W("l8", "360 − %s = %s" % (fx(gap), fx(x)))))
    beats.append(B("So the smaller angle is %s degrees." % fx(x), ANS("a", "Angle = %s" % deg(x)), MARK("a", deg(x))))
    beats.append(B("The trap is to keep the hour hand on the %d. It moves half a degree every minute." % h))
    beats.append(B("So: find each hand from 12, then take the difference."))
    steps = [("The minute hand turns 6° each minute.", "%d × 6 = %s" % (m, fx(min_pos))),
             ("The hour hand turns 30° each hour and half a degree each minute.", "%d × 30 + %d ÷ 2 = %s" % (h, m, fx(hour_pos))),
             ("Take the difference.", "%s − %s = %s" % (fx(big), fx(small), fx(gap)))]
    if gap > 180:
        steps.append(("That is more than 180°, so take it from 360° for the smaller angle.", "360 − %s = %s" % (fx(gap), fx(x))))
    steps.append(("The smaller angle is %s." % deg(x), None))
    hints = ["Measure each hand from the 12.",
             "The minute hand moves 6° a minute. The hour hand moves 30° an hour, which is half a degree a minute.",
             "A similar one: at 3:20 the minute hand is at 120° and the hour hand at 90° + 10° = 100°, so the angle is 20°."]
    return item("clock_angle", "Hard", text, deg(x), x, check, "Yes! The hands are %s apart." % deg(x), slips, hints, steps, beats, board=None)


def hand_turn(r, i):
    mode = ["min_sec", "min_min", "hour_hr", "hour_min"][i % 4]
    if mode == "min_sec":
        s = r.choice([120, 180, 240, 300, 420, 480, 600, 900])
        mins = F(s, 60)
        x = 6 * mins
        check = F(360 * s, 3600)
        text = "Through how many degrees does the minute hand of a clock turn in %d seconds?" % s
        lines = ["%d ÷ 60 = %s" % (s, fx(mins)), "%s × 6 = %s" % (fx(mins), fx(x))]
        first = "%d seconds is %s minutes, because 60 seconds make a minute." % (s, fx(mins))
        rate = "The minute hand turns 360 degrees in 60 minutes, which is 6 degrees each minute."
        # s ÷ 10 is always the answer here (6° a minute is s ÷ 10), so that slip cannot be an option:
        # the hour hand's half a degree a minute is used instead.
        wrong = [slip("%s ÷ 2" % fx(mins), "That uses half a degree a minute, the hour hand's turn: {sum}. The minute hand turns 6° a minute, and %d seconds is %d ÷ 60 = %s minutes." % (s, s, fx(mins)), deg),
                 slip("%s × 30" % fx(mins), "That uses 30 a minute: {sum}. But 30° is the hour hand's turn in a whole hour. The minute hand turns 6° a minute.", deg),
                 check_it(deg(x + 6), "Check it: %s ÷ 6 = %s minutes, but %d seconds is %d ÷ 60 = %s minutes." % (fx(x + 6), fx(F(x + 6, 6)), s, s, fx(mins)))]
    elif mode == "min_min":
        m = r.choice([7, 12, 14, 18, 25, 35, 40, 45])
        x = F(6 * m)
        check = F(360 * m, 60)
        text = "Through how many degrees does the minute hand of a clock turn in %d minutes?" % m
        lines = ["360 ÷ 60 = 6", "%d × 6 = %s" % (m, fx(x))]
        first = "The minute hand turns all the way round, 360 degrees, in 60 minutes."
        rate = "So it turns 6 degrees each minute."
        wrong = [slip("%d ÷ 2" % m, "That uses half a degree a minute, the hour hand's turn: {sum}. The minute hand turns 6° a minute.", deg),
                 slip("%d × 30" % m, "That uses 30 a minute: {sum}. The minute hand turns 360° in 60 minutes, which is 6° a minute.", deg) if 30 * m < 1000
                 else slip("360 − %s" % fx(x), "That is the part of the full turn still to go: {sum}. The hand has already turned %d × 6 = %s." % (m, fx(x)), deg),
                 check_it(deg(x + 6), "Check it: %s ÷ 6 = %s minutes, not %d." % (fx(x + 6), fx(F(x + 6, 6)), m))]
    elif mode == "hour_hr":
        hh = r.choice([2, 4, 5, 7])
        x = F(30 * hh)
        check = F(360 * hh, 12)
        text = "Through how many degrees does the hour hand of a clock turn from 12 o'clock to %d o'clock?" % hh
        lines = ["360 ÷ 12 = 30", "%d × 30 = %s" % (hh, fx(x))]
        first = "The hour hand goes all the way round, 360 degrees, in 12 hours."
        rate = "So it turns 30 degrees each hour."
        wrong = [slip("%d × 6" % hh, "That uses 6 a step, the minute hand's turn each minute: {sum}. The hour hand turns 30° each hour.", deg),
                 slip("360 − %s" % fx(x), "That is the angle the long way round: {sum}. The hand turns forward from 12 to %d." % hh, deg),
                 check_it(deg(x + 30), "Check it: %s ÷ 30 = %s hours, but from 12 to %d is %d hours." % (fx(x + 30), fx(F(x + 30, 30)), hh, hh))]
    else:
        m = r.choice([20, 30, 40, 50, 90, 100])
        x = F(m, 2)
        check = F(30 * m, 60)
        text = "Through how many degrees does the hour hand of a clock turn in %d minutes?" % m
        lines = ["30 ÷ 60 = 1/2", "%d ÷ 2 = %s" % (m, fx(x))]
        first = "The hour hand turns 30 degrees, from one number to the next, in 60 minutes."
        rate = "So each minute it turns half a degree."
        def half_check(v):
            return check_it(deg(v), "Check it: at half a degree a minute, %s° takes %s × 2 = %s minutes, not %d." % (fx(v), fx(v), fx(2 * v), m))
        assert 30 * m // 10 != x
        wrong = [slip("%d × 6" % m, "That uses 6 a minute, the minute hand's turn: {sum}. The hour hand turns only half a degree a minute.", deg)
                 if 6 * m < 400 else half_check(x * 4),
                 slip("%d ÷ 10 × 30" % m, "That turns 30 every 10 minutes: {sum}. The hour hand takes 60 minutes to turn 30°.", deg),
                 half_check(x + 5)]
    if len({o for o, _ in wrong} | {deg(x)}) != 4:
        raise Bad("dup")
    key = "ht%d" % i
    short = {"min_sec": "Minute hand in %s seconds: turn = ?", "min_min": "Minute hand in %s minutes: turn = ?",
             "hour_hr": "Hour hand from 12 to %s: turn = ?", "hour_min": "Hour hand in %s minutes: turn = ?"}[mode]
    n_in = {"min_sec": "s", "min_min": "m", "hour_hr": "hh", "hour_min": "m"}[mode]
    beats = [B("We want how far a clock hand turns. First, how fast does it turn?", G("l1", short % locals()[n_in]),
               W("l0", "Full turn = 360°", label=True))]
    beats.append(B(first, W("l2", lines[0])))
    ch, ai = ask_order(key, "yes", ["no"])
    beats.append(B(rate + " Shall we multiply by the time now?", ask=ASK(ch, ai, "Once we know the turn for one minute, or one hour, we multiply by how many there are.")))
    beats.append(B("Multiply.", W("l3", lines[1])))
    beats.append(B("So the hand turns %s degrees." % fx(x), ANS("a", "%s" % deg(x)), MARK("a", deg(x))))
    beats.append(B("Minute hand: 6 degrees a minute. Hour hand: 30 degrees an hour, half a degree a minute.",
                   W("r", "Minute hand 6° a minute, hour hand 30° an hour", label=True)))
    beats.append(B("Find the turn for one step, then multiply."))
    steps = [(first, lines[0]), (rate, None), ("Multiply.", lines[1])]
    hints = ["A full turn is 360°. How long does this hand take to go all the way round?",
             "The minute hand turns 6° a minute; the hour hand turns 30° an hour.",
             "A similar one: in 10 minutes the minute hand turns 10 × 6 = 60°."]
    return item("hand_turn", "Medium", text, deg(x), x, check, "Yes! The hand turns %s." % deg(x), wrong, hints, steps, beats, board=None)


def build():
    out = []
    out += generate("line_third", 7, line_third, 1)
    out += generate("point_missing", 6, point_missing, 1)
    out += generate("right_parts", 6, right_parts, 1)
    out += generate("comp_supp", 7, comp_supp, 1)
    out += generate("crossing", 6, crossing, 1)
    out += generate("times_partner", 7, times_partner, 1)
    out += generate("differ_by", 6, differ_by, 1)
    out += generate("ratio_angles", 7, ratio_angles, 1)
    out += generate("which_pair", 5, which_pair, 1)
    out += generate("clock_angle", 6, clock_angle, 1)
    out += generate("hand_turn", 4, hand_turn, 1)
    return out
